using GearGo.Exceptions;
using GearGo.Helpers;
using GearGo.Models.DTOs.GioThue;
using GearGo.Models.Entities;
using GearGo.Models.Enums;
using Microsoft.EntityFrameworkCore;

namespace GearGo.Services.Implements.DonThue;

public partial class GioThueService
{
    public async Task<GioThueResponse> ThemBoDoAsync(long maTaiKhoan, ThemBoDoRequest req, CancellationToken ct = default)
    {
        var chuanHoa = GioThueBoDoRules.ChuanHoaVaGopCacDong(req);
        var productIds = chuanHoa.CacDongGop.Select(d => d.MaSanPham).ToList();

        // Nạp tất cả sản phẩm trong 1 query duy nhất (0 N+1) để kiểm tồn tại và trạng thái kinh doanh
        var sanPhamMap = await _context.Set<SanPham>()
            .Where(s => productIds.Contains(s.MaSanPham))
            .ToDictionaryAsync(s => s.MaSanPham, ct);

        foreach (var dong in chuanHoa.CacDongGop)
        {
            if (!sanPhamMap.TryGetValue(dong.MaSanPham, out var sp))
                throw new KhongTimThayException($"Không tìm thấy sản phẩm mã {dong.MaSanPham}");

            if (sp.TrangThaiKinhDoanh != TrangThaiKinhDoanh.DangKinhDoanh)
            {
                throw new DuLieuKhongHopLeException(
                    DomainConstants.Errors.ProductDiscontinued,
                    $"Sản phẩm mã {dong.MaSanPham} đã ngừng kinh doanh hoặc tạm ngừng cho thuê, không thể thêm vào giỏ.");
            }
        }

        // Resolve MaKhachHang từ JWT trước rồi mới đọc giỏ hiện có (không tạo/ghi DB trước khi pass kiểm tồn kho)
        var trueMaKhachHang = await ResolveMaKhachHangAsync(maTaiKhoan);
        var gio = await _context.GioThues
            .Include(g => g.ChiTietGioThues)
                .ThenInclude(c => c.SanPham)
            .Include(g => g.KhuyenMai)
            .FirstOrDefaultAsync(g => g.MaKhachHang == trueMaKhachHang, ct);

        var lichDich = GioThueBoDoRules.GiaiQuyetLichGio(
            gio?.GioNhanDuKien,
            gio?.GioTraDuKien,
            req.GioNhan,
            req.GioTra,
            chuanHoa.CheDoXungDotLich);

        if (lichDich.GioNhan.HasValue && lichDich.GioTra.HasValue)
        {
            var khaDungMap = await _khaDungService.LayKhaDungNhieuAsync(productIds, lichDich.GioNhan.Value, lichDich.GioTra.Value);
            var soLuongTrongGio = (gio?.ChiTietGioThues ?? Enumerable.Empty<ChiTietGioThue>())
                .GroupBy(c => c.MaSanPham)
                .ToDictionary(g => g.Key, g => g.Sum(x => x.SoLuong));

            GioThueBoDoRules.KiemTraDuKhaDung(chuanHoa.CacDongGop, soLuongTrongGio, khaDungMap);
        }

        // Chỉ khởi tạo/cập nhật giỏ và lưu 1 lần duy nhất sau khi toàn bộ sản phẩm đều đạt kiểm tra khả dụng
        if (gio == null)
        {
            gio = new GioThue
            {
                MaKhachHang = trueMaKhachHang,
                NgayCapNhat = DateTime.UtcNow
            };
            _context.GioThues.Add(gio);
        }

        gio.GioNhanDuKien = lichDich.GioNhan;
        gio.GioTraDuKien = lichDich.GioTra;

        foreach (var dong in chuanHoa.CacDongGop)
        {
            var existing = gio.ChiTietGioThues.FirstOrDefault(c => c.MaSanPham == dong.MaSanPham);
            if (existing != null)
            {
                existing.SoLuong += dong.SoLuong;
            }
            else
            {
                gio.ChiTietGioThues.Add(new ChiTietGioThue
                {
                    MaSanPham = dong.MaSanPham,
                    SoLuong = dong.SoLuong,
                    SanPham = sanPhamMap[dong.MaSanPham]
                });
            }
        }

        gio.NgayCapNhat = DateTime.UtcNow;
        await _context.SaveChangesAsync(ct);
        return await BuildResponseAsync(gio);
    }
}
