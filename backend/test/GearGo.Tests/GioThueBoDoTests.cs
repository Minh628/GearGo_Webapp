using GearGo.Exceptions;
using GearGo.Models.DTOs.GioThue;
using GearGo.Models.Entities;
using GearGo.Models.Enums;
using GearGo.Services.Implements.DonThue;
using GearGo.Services.Implements.Kho;
using GearGo.Services.Implements.KhuyenMai;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace GearGo.Tests;

/// <summary>
/// Unit test Pure Core (GioThueBoDoRules) và Integration test cho GioThueService.ThemBoDoAsync.
/// </summary>
public class GioThueBoDoTests
{
    [Fact]
    public void Rules_GopTrungMaSanPham_GiuThuTuVaCongDonSoLuong()
    {
        var req = new ThemBoDoRequest
        {
            CacDong = new List<DongThemBoDoRequest>
            {
                new() { MaSanPham = 10, SoLuong = 2 },
                new() { MaSanPham = 20, SoLuong = 1 },
                new() { MaSanPham = 10, SoLuong = 3 }
            },
            XuLyXungDotLich = "ThayThe"
        };

        var kq = GioThueBoDoRules.ChuanHoaVaGopCacDong(req);

        Assert.Equal(CheDoXungDotLich.ThayThe, kq.CheDoXungDotLich);
        Assert.Equal(2, kq.CacDongGop.Count);
        Assert.Equal(new DongBoDoGop(10, 5), kq.CacDongGop[0]);
        Assert.Equal(new DongBoDoGop(20, 1), kq.CacDongGop[1]);
    }

    [Theory]
    [InlineData(0, 1)]
    [InlineData(-5, 1)]
    [InlineData(1, 0)]
    [InlineData(1, -2)]
    [InlineData(1, 100)]
    public void Rules_DongKhongHopLe_Nem400(long maSp, int soLuong)
    {
        var req = new ThemBoDoRequest
        {
            CacDong = new List<DongThemBoDoRequest> { new() { MaSanPham = maSp, SoLuong = soLuong } }
        };

        var ex = Assert.Throws<DuLieuKhongHopLeException>(() => GioThueBoDoRules.ChuanHoaVaGopCacDong(req));
        Assert.Equal("DAU_VAO_KHONG_HOP_LE", ex.MaLoi);
    }

    [Fact]
    public void Rules_ThieuCapThoiGianHoacNguoc_NemThoiGianSai()
    {
        var gioNhan = new DateTime(2026, 12, 25, 8, 0, 0, DateTimeKind.Utc);
        var thieuTra = new ThemBoDoRequest
        {
            GioNhan = gioNhan,
            CacDong = new List<DongThemBoDoRequest> { new() { MaSanPham = 1, SoLuong = 1 } }
        };
        var ex1 = Assert.Throws<DuLieuKhongHopLeException>(() => GioThueBoDoRules.ChuanHoaVaGopCacDong(thieuTra));
        Assert.Equal("THOI_GIAN_SAI", ex1.MaLoi);

        var nguoc = new ThemBoDoRequest
        {
            GioNhan = gioNhan,
            GioTra = gioNhan.AddHours(-1),
            CacDong = new List<DongThemBoDoRequest> { new() { MaSanPham = 1, SoLuong = 1 } }
        };
        var ex2 = Assert.Throws<DuLieuKhongHopLeException>(() => GioThueBoDoRules.ChuanHoaVaGopCacDong(nguoc));
        Assert.Equal("THOI_GIAN_SAI", ex2.MaLoi);
    }

    [Fact]
    public void Rules_XuLyXungDotLichNgoaiAllowlist_Nem400()
    {
        var req = new ThemBoDoRequest
        {
            XuLyXungDotLich = "GiuGiaHien",
            CacDong = new List<DongThemBoDoRequest> { new() { MaSanPham = 1, SoLuong = 1 } }
        };

        var ex = Assert.Throws<DuLieuKhongHopLeException>(() => GioThueBoDoRules.ChuanHoaVaGopCacDong(req));
        Assert.Equal("DAU_VAO_KHONG_HOP_LE", ex.MaLoi);
    }

    [Fact]
    public void Rules_Qua50Dong_Nem400()
    {
        var req = new ThemBoDoRequest
        {
            CacDong = Enumerable.Range(1, 51)
                .Select(i => new DongThemBoDoRequest { MaSanPham = i, SoLuong = 1 })
                .ToList()
        };

        var ex = Assert.Throws<DuLieuKhongHopLeException>(() => GioThueBoDoRules.ChuanHoaVaGopCacDong(req));
        Assert.Equal("DAU_VAO_KHONG_HOP_LE", ex.MaLoi);
    }

    [Fact]
    public async Task ThemBoDoAsync_TrungMaSanPhamVuotTon_Nem409VaKhongThemDoDang()
    {
        await using var db = TestDbFactory.CreateDb();
        var seed = await TestHelpers.SeedCoBanAsync(db); // SeedCoBanAsync có 2 thiết bị khả dụng cho seed.SanPham
        var gioSvc = TaoGioThueService(db);

        var gioNhan = DateTime.UtcNow.AddDays(5);
        var gioTra = DateTime.UtcNow.AddDays(7);

        // Tách 1 sản phẩm thành 2 dòng (2 + 1 = 3 > 2 khả dụng) -> phải bị chặn 409
        var ex = await Assert.ThrowsAsync<XungDotDuLieuException>(() => gioSvc.ThemBoDoAsync(seed.KhachTk.MaTaiKhoan, new ThemBoDoRequest
        {
            GioNhan = gioNhan,
            GioTra = gioTra,
            CacDong = new List<DongThemBoDoRequest>
            {
                new() { MaSanPham = seed.SanPham.MaSanPham, SoLuong = 2 },
                new() { MaSanPham = seed.SanPham.MaSanPham, SoLuong = 1 }
            }
        }));

        Assert.Equal("BO_DO_KHONG_CON_PHU_HOP", ex.MaLoi);
        Assert.Empty(await db.GioThues.ToListAsync());
        Assert.Empty(await db.ChiTietGioThues.ToListAsync());
    }

    [Fact]
    public async Task ThemBoDoAsync_MotMonHetHang_Nem409VaGioGiuNguyenKhongThemDoDang()
    {
        await using var db = TestDbFactory.CreateDb();
        var seed = await TestHelpers.SeedCoBanAsync(db);

        // Thêm sản phẩm thứ 2 nhưng không có thiết bị nào trong kho (khả dụng = 0)
        var spHetHang = new SanPham
        {
            MaDanhMuc = seed.DanhMuc.MaDanhMuc,
            MaSanPhamHienThi = "SP-HET-01",
            TenSanPham = "Đèn pin hết hàng",
            GiaThueMoiNgay = 50000,
            MucCocMoiThietBi = 100000,
            TrangThaiKinhDoanh = TrangThaiKinhDoanh.DangKinhDoanh
        };
        db.SanPhams.Add(spHetHang);
        await db.SaveChangesAsync();

        var gioSvc = TaoGioThueService(db);
        var lichCuNhan = DateTime.UtcNow.AddDays(3);
        var lichCuTra = DateTime.UtcNow.AddDays(5);

        // Tạo sẵn 1 món trong giỏ để kiểm chứng trạng thái giỏ giữ nguyên 100% khi bộ đồ mới fail
        await gioSvc.ThemBoDoAsync(seed.KhachTk.MaTaiKhoan, new ThemBoDoRequest
        {
            GioNhan = lichCuNhan,
            GioTra = lichCuTra,
            CacDong = new List<DongThemBoDoRequest> { new() { MaSanPham = seed.SanPham.MaSanPham, SoLuong = 1 } }
        });

        var lichMoiNhan = DateTime.UtcNow.AddDays(10);
        var lichMoiTra = DateTime.UtcNow.AddDays(12);

        // Bộ đồ gồm món 1 (đủ hàng) + món 2 (hết hàng) + ThayThe lịch -> phải fail 409 và không đổi lịch hay cộng món 1
        var ex = await Assert.ThrowsAsync<XungDotDuLieuException>(() => gioSvc.ThemBoDoAsync(seed.KhachTk.MaTaiKhoan, new ThemBoDoRequest
        {
            GioNhan = lichMoiNhan,
            GioTra = lichMoiTra,
            XuLyXungDotLich = "ThayThe",
            CacDong = new List<DongThemBoDoRequest>
            {
                new() { MaSanPham = seed.SanPham.MaSanPham, SoLuong = 1 },
                new() { MaSanPham = spHetHang.MaSanPham, SoLuong = 1 }
            }
        }));

        Assert.Equal("BO_DO_KHONG_CON_PHU_HOP", ex.MaLoi);

        var gioSau = await gioSvc.LayGioAsync(seed.KhachTk.MaTaiKhoan);
        Assert.Single(gioSau.ChiTiet);
        Assert.Equal(1, gioSau.ChiTiet[0].SoLuong);
        Assert.Equal(lichCuNhan, gioSau.GioNhanDuKien);
        Assert.Equal(lichCuTra, gioSau.GioTraDuKien);
    }

    [Fact]
    public async Task ThemBoDoAsync_XungDotLich_Bao409_GiuHienTai_Va_ThayThe()
    {
        await using var db = TestDbFactory.CreateDb();
        var seed = await TestHelpers.SeedCoBanAsync(db);
        var gioSvc = TaoGioThueService(db);

        var lichA_Nhan = new DateTime(2026, 12, 24, 8, 0, 0, DateTimeKind.Utc);
        var lichA_Tra = new DateTime(2026, 12, 26, 8, 0, 0, DateTimeKind.Utc);
        var lichB_Nhan = new DateTime(2026, 12, 28, 8, 0, 0, DateTimeKind.Utc);
        var lichB_Tra = new DateTime(2026, 12, 30, 8, 0, 0, DateTimeKind.Utc);

        await gioSvc.ThemBoDoAsync(seed.KhachTk.MaTaiKhoan, new ThemBoDoRequest
        {
            GioNhan = lichA_Nhan,
            GioTra = lichA_Tra,
            CacDong = new List<DongThemBoDoRequest> { new() { MaSanPham = seed.SanPham.MaSanPham, SoLuong = 1 } }
        });

        // 1. Không truyền XuLyXungDotLich -> 409 NGAY_GIO_KHAC_GIO_HIEN_TAI
        var ex = await Assert.ThrowsAsync<XungDotDuLieuException>(() => gioSvc.ThemBoDoAsync(seed.KhachTk.MaTaiKhoan, new ThemBoDoRequest
        {
            GioNhan = lichB_Nhan,
            GioTra = lichB_Tra,
            CacDong = new List<DongThemBoDoRequest> { new() { MaSanPham = seed.SanPham.MaSanPham, SoLuong = 1 } }
        }));
        Assert.Equal("NGAY_GIO_KHAC_GIO_HIEN_TAI", ex.MaLoi);

        // 2. Truyền GiuHienTai -> giữ lịch A và cộng dồn số lượng lên 2
        var giuRes = await gioSvc.ThemBoDoAsync(seed.KhachTk.MaTaiKhoan, new ThemBoDoRequest
        {
            GioNhan = lichB_Nhan,
            GioTra = lichB_Tra,
            XuLyXungDotLich = "GiuHienTai",
            CacDong = new List<DongThemBoDoRequest> { new() { MaSanPham = seed.SanPham.MaSanPham, SoLuong = 1 } }
        });
        Assert.Equal(lichA_Nhan, giuRes.GioNhanDuKien);
        Assert.Equal(lichA_Tra, giuRes.GioTraDuKien);
        Assert.Equal(2, giuRes.ChiTiet[0].SoLuong);

        // Giảm bớt để kiểm tra ThayThe mà không đụng trần tồn kho 2
        await gioSvc.CapNhatSoLuongAsync(seed.KhachTk.MaTaiKhoan, giuRes.ChiTiet[0].MaChiTietGio, new CapNhatSoLuongRequest { SoLuongMoi = 1 });

        // 3. Truyền ThayThe -> cập nhật sang lịch B
        var thayRes = await gioSvc.ThemBoDoAsync(seed.KhachTk.MaTaiKhoan, new ThemBoDoRequest
        {
            GioNhan = lichB_Nhan,
            GioTra = lichB_Tra,
            XuLyXungDotLich = "ThayThe",
            CacDong = new List<DongThemBoDoRequest> { new() { MaSanPham = seed.SanPham.MaSanPham, SoLuong = 1 } }
        });
        Assert.Equal(lichB_Nhan, thayRes.GioNhanDuKien);
        Assert.Equal(lichB_Tra, thayRes.GioTraDuKien);
        Assert.Equal(2, thayRes.ChiTiet[0].SoLuong);
    }

    [Fact]
    public async Task ThemBoDoAsync_SanPhamNgungKinhDoanh_Nem400VaKhongLuu()
    {
        await using var db = TestDbFactory.CreateDb();
        var seed = await TestHelpers.SeedCoBanAsync(db);
        seed.SanPham.TrangThaiKinhDoanh = TrangThaiKinhDoanh.NgungKinhDoanh;
        await db.SaveChangesAsync();

        var gioSvc = TaoGioThueService(db);

        await Assert.ThrowsAsync<DuLieuKhongHopLeException>(() => gioSvc.ThemBoDoAsync(seed.KhachTk.MaTaiKhoan, new ThemBoDoRequest
        {
            CacDong = new List<DongThemBoDoRequest> { new() { MaSanPham = seed.SanPham.MaSanPham, SoLuong = 1 } }
        }));

        Assert.Empty(await db.ChiTietGioThues.ToListAsync());
    }

    private static GioThueService TaoGioThueService(GearGo.Data.ApplicationDbContext db) =>
        new(db, new BaoGiaService(), new KhuyenMaiService(db), new KhaDungService(db));
}
