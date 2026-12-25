using System.Net;
using System.Text;
using System.Text.Json;
using GearGo.Configuration;
using GearGo.Controllers.Common;
using GearGo.Data;
using GearGo.Exceptions;
using GearGo.Helpers;
using GearGo.Models.DTOs.Chatbot;
using GearGo.Models.DTOs.ChinhSach;
using GearGo.Models.Entities;
using GearGo.Models.Enums;
using GearGo.Services.Implements.Kho;
using GearGo.Services.Implements.NoiDung;
using GearGo.Services.Interfaces;
using GearGo.Tests.Infrastructure;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Xunit;

namespace GearGo.Tests;

/// <summary>
/// Kiểm thử TASK-01 (Chatbot Hybrid Backend):
/// - Pure Core ChatbotCatalogFilterCore (bỏ dấu tiếng Việt đ/Đ, giá decimal, sức chứa, quy đổi ngày VN 08:00-18:00).
/// - ChatbotCatalogService realtime (tái dùng IKhaDungService, cập nhật tức thì thêm/sửa/ngừng SP).
/// - Fail-closed X-N8N-API-KEY trên POST /api/chatbot/internal/catalog-search.
/// - ChatbotRateLimiter dọn _windows hết hạn (chống memory leak).
/// - ChinhSachService auto re-ingest sau commit Tx không bao giờ làm hỏng phản hồi Admin.
/// </summary>
public class ChatbotCatalogTests : IDisposable
{
    private readonly SqliteConnection _conn;
    private readonly ApplicationDbContext _db;
    private readonly long _dmLeuId;
    private readonly long _dmAnId;

    public ChatbotCatalogTests()
    {
        _conn = new SqliteConnection("DataSource=:memory:");
        _conn.Open();

        var dbOptions = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseSqlite(_conn)
            .Options;

        _db = new TestApplicationDbContext(dbOptions);
        _db.Database.EnsureCreated();

        var dmLeu = new DanhMucSanPham { TenDanhMuc = "Lều cắm trại", ThuTuHienThi = 1, TrangThai = "HienThi" };
        var dmAn = new DanhMucSanPham { TenDanhMuc = "Danh mục ẩn", ThuTuHienThi = 2, TrangThai = "An" };
        _db.DanhMucSanPhams.AddRange(dmLeu, dmAn);
        _db.SaveChanges();

        _dmLeuId = dmLeu.MaDanhMuc;
        _dmAnId = dmAn.MaDanhMuc;
    }

    public void Dispose()
    {
        _db.Dispose();
        _conn.Dispose();
    }

    [Fact]
    public void PureCore_QuyDoiNgayVietNam_KhopChinhXacBangViDuChuan()
    {
        // Giả lập now = 2026-12-25 11:30 +07:00 => 2026-12-25T04:30:00Z
        var nowUtc = new DateTime(2026, 12, 25, 4, 30, 0, DateTimeKind.Utc);

        // 1. Ngày tương lai: 2026-12-26 08:00 +07 -> 2026-12-28 18:00 +07
        var future = ChatbotCatalogFilterCore.ResolveVietnamRentalWindow("2026-12-26", "2026-12-28", nowUtc);
        Assert.Equal("valid", future.DateStatus);
        Assert.Equal(new DateTime(2026, 12, 26, 1, 0, 0, DateTimeKind.Utc), future.GioNhanUtc);
        Assert.Equal(new DateTime(2026, 12, 28, 11, 0, 0, DateTimeKind.Utc), future.GioTraUtc);

        // 2. Hôm nay đã qua 08:00 VN: tự nâng gioNhan lên nowUtc + 15 phút
        var today = ChatbotCatalogFilterCore.ResolveVietnamRentalWindow("2026-12-25", "2026-12-26", nowUtc);
        Assert.Equal("adjusted_today", today.DateStatus);
        Assert.Equal(new DateTime(2026, 12, 25, 4, 45, 0, DateTimeKind.Utc), today.GioNhanUtc);
        Assert.Equal(new DateTime(2026, 12, 26, 11, 0, 0, DateTimeKind.Utc), today.GioTraUtc);

        // 3. Quá khứ: đánh dấu past_date, không trả cửa sổ UTC
        var past = ChatbotCatalogFilterCore.ResolveVietnamRentalWindow("2026-12-24", "2026-12-24", nowUtc);
        Assert.Equal("past_date", past.DateStatus);
        Assert.Null(past.GioNhanUtc);
        Assert.NotNull(past.DateWarning);

        // 4. Khoảng ngày > 30 ngày: ném 400 CHAT_DATE_RANGE_TOO_LARGE
        var ex = Assert.Throws<DuLieuKhongHopLeException>(() =>
            ChatbotCatalogFilterCore.ResolveVietnamRentalWindow("2026-12-26", "2027-02-10", nowUtc));
        Assert.Equal("CHAT_DATE_RANGE_TOO_LARGE", ex.MaLoi);
    }

    [Fact]
    public void PureCore_BoDauTiengVietVaSucChua_UuTienSatNhat()
    {
        Assert.Equal("leu da ngoai cho 4 nguoi", ChatbotCatalogFilterCore.NormalizeVietnamese("Lều Dã Ngoại cho 4 Người"));
        Assert.Equal("den pin da nang", ChatbotCatalogFilterCore.NormalizeVietnamese("Đèn pin đa năng"));

        var items = new List<ChatbotCatalogCandidate>
        {
            new(1, "Lều 2 người", "Lều cắm trại", "Naturehike", 2, 180000m, 400000m, null, null),
            new(2, "Lều 6 người", "Lều cắm trại", "Coleman", 6, 420000m, 900000m, null, null),
            new(3, "Lều 4 người", "Lều cắm trại", "Naturehike", 4, 300000m, 700000m, null, null),
        };
        var query = ChatbotCatalogFilterCore.ParseAndValidateQuery(new ChatbotCatalogSearchRequest
        {
            Keyword = "leu",
            Capacity = 3
        });

        var filtered = ChatbotCatalogFilterCore.FilterAndSortProducts(items, query);
        Assert.Equal(2, filtered.Count);
        Assert.Equal(3, filtered[0].MaSanPham); // Lều 4 người sát 3 nhất đứng trước Lều 6 người
        Assert.Equal(2, filtered[1].MaSanPham);
    }

    [Fact]
    public async Task T01_A01_LocLeuDuoi500k_ChinhXacVaLoaiSanPhamKhongHopLe()
    {
        _db.SanPhams.AddRange(
            new SanPham { MaDanhMuc = _dmLeuId, MaSanPhamHienThi = "L1", TenSanPham = "Lều Đà Lạt 490k", SucChua = 4, GiaThueMoiNgay = 490000m, MucCocMoiThietBi = 500000m, GiaTriBoiThuong = 2000000m, TrangThaiKinhDoanh = TrangThaiKinhDoanh.DangKinhDoanh },
            new SanPham { MaDanhMuc = _dmLeuId, MaSanPhamHienThi = "L2", TenSanPham = "Lều Đúng 500k", SucChua = 4, GiaThueMoiNgay = 500000m, MucCocMoiThietBi = 500000m, GiaTriBoiThuong = 2000000m, TrangThaiKinhDoanh = TrangThaiKinhDoanh.DangKinhDoanh },
            new SanPham { MaDanhMuc = _dmLeuId, MaSanPhamHienThi = "L3", TenSanPham = "Lều Đã Ngừng 200k", SucChua = 2, GiaThueMoiNgay = 200000m, MucCocMoiThietBi = 300000m, GiaTriBoiThuong = 1000000m, TrangThaiKinhDoanh = TrangThaiKinhDoanh.NgungKinhDoanh },
            new SanPham { MaDanhMuc = _dmAnId, MaSanPhamHienThi = "L4", TenSanPham = "Lều Danh Mục Ẩn 200k", SucChua = 2, GiaThueMoiNgay = 200000m, MucCocMoiThietBi = 300000m, GiaTriBoiThuong = 1000000m, TrangThaiKinhDoanh = TrangThaiKinhDoanh.DangKinhDoanh }
        );
        await _db.SaveChangesAsync();

        var svc = new ChatbotCatalogService(_db, new StubKhaDungService(_ => 2));
        var res = await svc.TimKiemRealtimeAsync(new ChatbotCatalogSearchRequest
        {
            Keyword = "leu",
            MaxPrice = 500000m,
            MaxPriceExclusive = true
        });

        var item = Assert.Single(res.Items);
        Assert.Equal("Lều Đà Lạt 490k", item.TenSanPham);
        Assert.Equal(490000m, item.GiaThueMoiNgay);
        Assert.Equal(new[] { "Lều cắm trại" }, res.Categories);
    }

    [Fact]
    public async Task T01_A02_A03_KiemTraTonKhoTheoKhoangNgay_HomNayVaQuaKhu()
    {
        var spCon = new SanPham { MaDanhMuc = _dmLeuId, MaSanPhamHienThi = "L-CON", TenSanPham = "Lều Còn Hàng", GiaThueMoiNgay = 250000m, MucCocMoiThietBi = 500000m, GiaTriBoiThuong = 1500000m, TrangThaiKinhDoanh = TrangThaiKinhDoanh.DangKinhDoanh };
        var spHet = new SanPham { MaDanhMuc = _dmLeuId, MaSanPhamHienThi = "L-HET", TenSanPham = "Lều Hết Hàng", GiaThueMoiNgay = 220000m, MucCocMoiThietBi = 500000m, GiaTriBoiThuong = 1500000m, TrangThaiKinhDoanh = TrangThaiKinhDoanh.DangKinhDoanh };
        _db.SanPhams.AddRange(spCon, spHet);
        await _db.SaveChangesAsync();

        var fakeClock = new FixedTimeProvider(new DateTimeOffset(2026, 12, 25, 4, 30, 0, TimeSpan.Zero));
        var stubKhaDung = new StubKhaDungService(id => id == spCon.MaSanPham ? 3 : 0);
        var svc = new ChatbotCatalogService(_db, stubKhaDung, fakeClock);

        // Khoảng ngày 26/12-28/12: mặc định onlyAvailable=true → chỉ trả SP còn hàng
        var futureRes = await svc.TimKiemRealtimeAsync(new ChatbotCatalogSearchRequest
        {
            FromDate = "2026-12-26",
            ToDate = "2026-12-28"
        });
        Assert.Equal("valid", futureRes.DateStatus);
        var only = Assert.Single(futureRes.Items);
        Assert.Equal(spCon.MaSanPham, only.MaSanPham);
        Assert.Equal(3, only.SoLuongKhaDung);
        Assert.Equal(1, stubKhaDung.CallCount);

        // Hôm nay sau 08:00 VN → adjusted_today + tồn kho > 0
        var todayRes = await svc.TimKiemRealtimeAsync(new ChatbotCatalogSearchRequest
        {
            FromDate = "2026-12-25",
            ToDate = "2026-12-26"
        });
        Assert.Equal("adjusted_today", todayRes.DateStatus);
        Assert.Single(todayRes.Items);
        Assert.Equal(2, stubKhaDung.CallCount);

        // Ngày quá khứ → past_date và KHÔNG gọi KhaDungService
        var pastRes = await svc.TimKiemRealtimeAsync(new ChatbotCatalogSearchRequest
        {
            FromDate = "2026-12-24",
            ToDate = "2026-12-24"
        });
        Assert.Equal("past_date", pastRes.DateStatus);
        Assert.Empty(pastRes.Items);
        Assert.Equal(2, stubKhaDung.CallCount);
    }

    [Fact]
    public async Task T01_A04_ThemSuaNgungSanPham_PhanAnhRealtimeTucThi()
    {
        var spCu = new SanPham { MaDanhMuc = _dmLeuId, MaSanPhamHienThi = "SP-OLD", TenSanPham = "Lều Cũ", GiaThueMoiNgay = 200000m, MucCocMoiThietBi = 400000m, GiaTriBoiThuong = 1200000m, TrangThaiKinhDoanh = TrangThaiKinhDoanh.DangKinhDoanh };
        _db.SanPhams.Add(spCu);
        await _db.SaveChangesAsync();

        var svc = new ChatbotCatalogService(_db, new KhaDungService(_db));

        // 1. Admin thêm mới sản phẩm "ABC"
        var spMoi = new SanPham { MaDanhMuc = _dmLeuId, MaSanPhamHienThi = "SP-ABC", TenSanPham = "Lều ABC Siêu Nhẹ", GiaThueMoiNgay = 350000m, MucCocMoiThietBi = 700000m, GiaTriBoiThuong = 2500000m, TrangThaiKinhDoanh = TrangThaiKinhDoanh.DangKinhDoanh };
        _db.SanPhams.Add(spMoi);
        await _db.SaveChangesAsync();

        var afterCreate = await svc.TimKiemRealtimeAsync(new ChatbotCatalogSearchRequest { SortBy = "newest", Limit = 5 });
        Assert.Equal("Lều ABC Siêu Nhẹ", afterCreate.Items[0].TenSanPham);
        Assert.Equal(350000m, afterCreate.Items[0].GiaThueMoiNgay);

        // 2. Admin đổi giá rồi ngừng kinh doanh "ABC"
        spMoi.GiaThueMoiNgay = 290000m;
        await _db.SaveChangesAsync();
        var afterPrice = await svc.TimKiemRealtimeAsync(new ChatbotCatalogSearchRequest { Keyword = "abc" });
        Assert.Equal(290000m, Assert.Single(afterPrice.Items).GiaThueMoiNgay);

        spMoi.TrangThaiKinhDoanh = TrangThaiKinhDoanh.NgungKinhDoanh;
        await _db.SaveChangesAsync();
        var afterStop = await svc.TimKiemRealtimeAsync(new ChatbotCatalogSearchRequest { Keyword = "abc" });
        Assert.Empty(afterStop.Items);
    }

    [Fact]
    public async Task T01_A05_InternalEndpoint_FailClosedKhiApiKeyRongHoacSai()
    {
        var catalogSvc = new ChatbotCatalogService(_db, new StubKhaDungService(_ => 1));
        var dummyProxy = new ThrowingChatbotProxy();

        // 1. Server chưa cấu hình ApiKey (rỗng) -> vẫn phải từ chối 401 (fail-closed)
        var ctrlEmptyKey = CreateController(dummyProxy, catalogSvc, configuredApiKey: "", requestHeaderKey: "");
        var r1 = await ctrlEmptyKey.TimKiemCatalogNoiBo(new ChatbotCatalogSearchRequest(), CancellationToken.None);
        Assert.IsType<UnauthorizedObjectResult>(r1);

        // 2. Server có ApiKey nhưng header sai -> 401
        var ctrlWrongKey = CreateController(dummyProxy, catalogSvc, configuredApiKey: "secret-abc", requestHeaderKey: "wrong-key");
        var r2 = await ctrlWrongKey.TimKiemCatalogNoiBo(new ChatbotCatalogSearchRequest(), CancellationToken.None);
        Assert.IsType<UnauthorizedObjectResult>(r2);

        // 3. Khớp ApiKey -> 200 OK
        var ctrlValidKey = CreateController(dummyProxy, catalogSvc, configuredApiKey: "secret-abc", requestHeaderKey: "secret-abc");
        var r3 = await ctrlValidKey.TimKiemCatalogNoiBo(new ChatbotCatalogSearchRequest(), CancellationToken.None);
        Assert.IsType<OkObjectResult>(r3);
    }

    [Fact]
    public void T01_A06_RateLimiter_DonWindowsHetHanChongMemoryLeak()
    {
        var clock = new DongHoGia();
        var limiter = new ChatbotRateLimiter(clock);

        for (var i = 0; i < 600; i++)
        {
            Assert.True(limiter.TryConsumeRateLimit($"ip:10.0.{i / 256}.{i % 256}", 20, out _));
        }
        Assert.Equal(600, limiter.TrackedActorCount);

        // Tua đồng hồ qua 65 giây rồi gửi 1 request mới -> toàn bộ 600 actor cũ phải được dọn sạch
        clock.Tien(TimeSpan.FromSeconds(65));
        Assert.True(limiter.TryConsumeRateLimit("ip:fresh-actor", 20, out _));
        Assert.Equal(1, limiter.TrackedActorCount);
    }

    [Fact]
    public async Task T01_A07_ChinhSachTaoPhienBan_VanThanhCongKhiWebhookReingestLoi()
    {
        await using var db = TestDbFactory.CreateDb();
        var seed = await TestHelpers.SeedCoBanAsync(db);
        var failingProxy = new ThrowingChatbotProxy();
        var csSvc = new ChinhSachService(db, NullLogger<ChinhSachService>.Instance, failingProxy);

        var res = await csSvc.TaoPhienBanAsync(new TaoChinhSachRequest
        {
            TenChinhSach = "Chính sách Hybrid Test",
            ThoiDiemApDung = DateTime.UtcNow.AddMinutes(5),
            NoiDung = new NoiDungChinhSachDto
            {
                ThoiGianGiuChoPhut = 30,
                HeSoTre = 1.5m,
                TyLeCocPhanTram = 50m,
                HanMucNhanVien = 500000m,
                HuyDon = new NoiDungChinhSachDto.HuyDonDto { TyLeGiuLaiTu24Den48Gio = 0.2m, TyLeGiuLaiDuoi24Gio = 0.5m },
                KhongDenNhan = new NoiDungChinhSachDto.KhongDenNhanDto { SoPhutChoSauGioNhan = 60, TyLeGiuLaiTienThue = 1.0m }
            }
        }, seed.AdminTk.MaTaiKhoan);

        Assert.True(res.ThanhCong);
        Assert.Equal(2, res.DuLieu!.PhienBan);

        // Đợi ngắn cho fire-and-forget hoàn tất và xác nhận webhook đã được gọi nhưng không ảnh hưởng kết quả
        await failingProxy.CalledTask.WaitAsync(TimeSpan.FromSeconds(2));
        Assert.True(failingProxy.ReingestCalled);
    }

    [Fact]
    public async Task KichHoatReingest_ChuaCauHinhHoacThanhCong_TraKetQuaDungContract()
    {
        var unconfigured = new ChatbotProxyService(
            new HttpClient(new InlineHandler((_, _) => Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)))),
            _db,
            Options.Create(new ChatbotOptions { ReingestWebhookUrl = "" }),
            new ChatbotRateLimiter(new DongHoGia()),
            NullLogger<ChatbotProxyService>.Instance);

        var rEmpty = await unconfigured.KichHoatReingestAsync("admin");
        Assert.False(rEmpty.Ok);
        Assert.Equal("CHAT_REINGEST_NOT_CONFIGURED", rEmpty.ErrorCode);

        string? capturedHeader = null;
        var configured = new ChatbotProxyService(
            new HttpClient(new InlineHandler((req, _) =>
            {
                capturedHeader = req.Headers.TryGetValues("X-N8N-API-KEY", out var vals) ? vals.FirstOrDefault() : null;
                return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(JsonSerializer.Serialize(new { ok = true, upserted = 9, pruned = 3 }), Encoding.UTF8, "application/json")
                });
            })),
            _db,
            Options.Create(new ChatbotOptions { ReingestWebhookUrl = "http://n8n.internal/webhook/geargo-rag-reingest", ApiKey = "k-123" }),
            new ChatbotRateLimiter(new DongHoGia()),
            NullLogger<ChatbotProxyService>.Instance);

        var rOk = await configured.KichHoatReingestAsync("chinh_sach_v2");
        Assert.True(rOk.Ok);
        Assert.Equal(9, rOk.Upserted);
        Assert.Equal(3, rOk.Pruned);
        Assert.Equal("k-123", capturedHeader);
    }

    private static ChatbotController CreateController(
        IChatbotProxyService proxy,
        IChatbotCatalogService catalog,
        string configuredApiKey,
        string? requestHeaderKey)
    {
        var controller = new ChatbotController(proxy, catalog, Options.Create(new ChatbotOptions { ApiKey = configuredApiKey }));
        var httpContext = new DefaultHttpContext();
        if (!string.IsNullOrEmpty(requestHeaderKey))
            httpContext.Request.Headers["X-N8N-API-KEY"] = requestHeaderKey;
        controller.ControllerContext = new ControllerContext { HttpContext = httpContext };
        return controller;
    }

    private sealed class StubKhaDungService : IKhaDungService
    {
        private readonly Func<long, int> _stockResolver;
        public int CallCount { get; private set; }

        public StubKhaDungService(Func<long, int> stockResolver) => _stockResolver = stockResolver;

        public Task<int> LayKhaDungAsync(long maSanPham, DateTime gioNhan, DateTime gioTra)
        {
            CallCount++;
            return Task.FromResult(_stockResolver(maSanPham));
        }

        public Task<Dictionary<long, int>> LayKhaDungNhieuAsync(IEnumerable<long> maSanPhams, DateTime gioNhan, DateTime gioTra)
        {
            CallCount++;
            return Task.FromResult(maSanPhams.Distinct().ToDictionary(id => id, id => _stockResolver(id)));
        }
    }

    private sealed class ThrowingChatbotProxy : IChatbotProxyService
    {
        private readonly TaskCompletionSource<bool> _tcs = new(TaskCreationOptions.RunContinuationsAsynchronously);
        public bool ReingestCalled { get; private set; }
        public Task CalledTask => _tcs.Task;

        public Task<ChatMessageResponse> GuiTinNhanAsync(ChatMessageRequest req, string actorKey, CancellationToken ct = default)
            => throw new NotImplementedException();

        public Task<ChatbotReingestResponse> KichHoatReingestAsync(string reason, CancellationToken ct = default)
        {
            ReingestCalled = true;
            _tcs.TrySetResult(true);
            throw new HttpRequestException("Simulated n8n unreachable");
        }
    }

    private sealed class InlineHandler : HttpMessageHandler
    {
        private readonly Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> _fn;
        public InlineHandler(Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> fn) => _fn = fn;
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
            => _fn(request, cancellationToken);
    }

    private sealed class FixedTimeProvider : TimeProvider
    {
        private readonly DateTimeOffset _utcNow;
        public FixedTimeProvider(DateTimeOffset utcNow) => _utcNow = utcNow;
        public override DateTimeOffset GetUtcNow() => _utcNow;
    }
}
