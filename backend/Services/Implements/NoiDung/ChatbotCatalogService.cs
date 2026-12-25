using GearGo.Data;
using GearGo.Helpers;
using GearGo.Models.DTOs.Chatbot;
using GearGo.Models.Enums;
using GearGo.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace GearGo.Services.Implements.NoiDung;

/// <summary>
/// Imperative Shell cho truy vấn Live DB của Chatbot Hybrid:
/// Chỉ đọc AsNoTracking (0 ghi DB, 0 transaction), lọc sản phẩm DangKinhDoanh + danh mục HienThi,
/// gọi ChatbotCatalogFilterCore và tái dùng IKhaDungService cho tồn kho theo khoảng ngày.
/// </summary>
public sealed class ChatbotCatalogService : IChatbotCatalogService
{
    private readonly ApplicationDbContext _db;
    private readonly IKhaDungService _khaDungService;
    private readonly TimeProvider _timeProvider;

    public ChatbotCatalogService(
        ApplicationDbContext db,
        IKhaDungService khaDungService,
        TimeProvider? timeProvider = null)
    {
        _db = db;
        _khaDungService = khaDungService;
        _timeProvider = timeProvider ?? TimeProvider.System;
    }

    public async Task<ChatbotCatalogSearchResponse> TimKiemRealtimeAsync(
        ChatbotCatalogSearchRequest req,
        CancellationToken ct = default)
    {
        var query = ChatbotCatalogFilterCore.ParseAndValidateQuery(req);
        var nowUtc = _timeProvider.GetUtcNow().UtcDateTime;
        var window = ChatbotCatalogFilterCore.ResolveVietnamRentalWindow(query.FromDate, query.ToDate, nowUtc);
        var suggestCombos = ChatbotCatalogFilterCore.ShouldSuggestCombos(query);

        var categories = await _db.DanhMucSanPhams.AsNoTracking()
            .Where(d => d.TrangThai == "HienThi")
            .OrderBy(d => d.ThuTuHienThi)
            .ThenBy(d => d.MaDanhMuc)
            .Select(d => d.TenDanhMuc)
            .ToListAsync(ct);

        // Nếu ngày đã qua trong quá khứ: không gọi KhaDungService trả 0 mập mờ mà báo rõ dateStatus cho LLM
        if (window.DateStatus == "past_date")
        {
            return new ChatbotCatalogSearchResponse
            {
                Items = Array.Empty<ChatbotCatalogItemDto>(),
                TotalMatched = 0,
                Categories = categories,
                DateStatus = window.DateStatus,
                DateWarning = window.DateWarning,
                SuggestCombosPage = suggestCombos
            };
        }

        // Chỉ nạp sản phẩm đang kinh doanh thuộc danh mục hiển thị (lọc tiếng Việt không dấu chạy ở Pure Core C#)
        var activeRows = await _db.SanPhams.AsNoTracking()
            .Where(s => s.TrangThaiKinhDoanh == TrangThaiKinhDoanh.DangKinhDoanh
                        && s.DanhMuc.TrangThai == "HienThi")
            .Select(s => new ChatbotCatalogCandidate(
                s.MaSanPham,
                s.TenSanPham,
                s.DanhMuc.TenDanhMuc,
                s.ThuongHieu,
                s.SucChua,
                s.GiaThueMoiNgay,
                s.MucCocMoiThietBi,
                s.MoTa,
                s.ThongSo))
            .ToListAsync(ct);

        var matched = ChatbotCatalogFilterCore.FilterAndSortProducts(activeRows, query);
        if (matched.Count == 0)
        {
            return new ChatbotCatalogSearchResponse
            {
                Items = Array.Empty<ChatbotCatalogItemDto>(),
                TotalMatched = 0,
                Categories = categories,
                DateStatus = window.DateStatus,
                DateWarning = window.DateWarning,
                SuggestCombosPage = suggestCombos
            };
        }

        var matchedIds = matched.Select(x => x.MaSanPham).ToList();
        Dictionary<long, int> availabilityMap;
        if (window.GioNhanUtc.HasValue && window.GioTraUtc.HasValue)
        {
            availabilityMap = await _khaDungService.LayKhaDungNhieuAsync(
                matchedIds,
                window.GioNhanUtc.Value,
                window.GioTraUtc.Value);
        }
        else
        {
            availabilityMap = await _db.ThietBis.AsNoTracking()
                .Where(t => matchedIds.Contains(t.MaSanPhamHienTai)
                            && t.TrangThaiSuDung == TrangThaiThietBi.SanSang)
                .GroupBy(t => t.MaSanPhamHienTai)
                .Select(g => new { MaSanPham = g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.MaSanPham, x => x.Count, ct);
        }

        // Mặc định bật onlyAvailable khi khách hỏi tồn kho theo khoảng ngày cụ thể
        var onlyAvailable = query.OnlyAvailable ?? window.GioNhanUtc.HasValue;

        var filteredWithStock = matched
            .Select(sp => (Product: sp, Available: availabilityMap.GetValueOrDefault(sp.MaSanPham, 0)))
            .Where(x => !onlyAvailable || x.Available > 0)
            .ToList();

        var items = filteredWithStock
            .Take(query.Limit)
            .Select(x => new ChatbotCatalogItemDto
            {
                MaSanPham = x.Product.MaSanPham,
                TenSanPham = x.Product.TenSanPham,
                TenDanhMuc = x.Product.TenDanhMuc,
                ThuongHieu = x.Product.ThuongHieu,
                SucChua = x.Product.SucChua,
                GiaThueMoiNgay = x.Product.GiaThueMoiNgay,
                MucCocMoiThietBi = x.Product.MucCocMoiThietBi,
                SoLuongKhaDung = x.Available,
                MoTaNgan = ChatbotCatalogFilterCore.SanitizeShortDescription(x.Product.MoTa)
            })
            .ToList();

        return new ChatbotCatalogSearchResponse
        {
            Items = items,
            TotalMatched = filteredWithStock.Count,
            Categories = categories,
            DateStatus = window.DateStatus,
            DateWarning = window.DateWarning,
            SuggestCombosPage = suggestCombos
        };
    }
}
