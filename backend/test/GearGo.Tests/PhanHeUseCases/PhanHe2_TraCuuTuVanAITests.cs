using GearGo.Models.DTOs.GioThue;
using GearGo.Models.DTOs.SanPham;
using GearGo.Services.Implements.DonThue;
using GearGo.Services.Implements.Kho;
using GearGo.Services.Implements.KhuyenMai;
using GearGo.Services.Implements.NoiDung;
using Xunit;

namespace GearGo.Tests;

/// <summary>
/// Kiểm thử Phân hệ 2: Tra cứu dụng cụ, kiểm tra khả dụng và thêm bộ đồ vào giỏ thuê (UC2.1 – UC2.4).
/// </summary>
public class PhanHe2_TraCuuTuVanAITests
{
    [Fact]
    public async Task UC2_1_Den_UC2_3_TimKiemSanPham_Va_KiemTraKhaDung()
    {
        await using var db = TestDbFactory.CreateDb();
        var seed = await TestHelpers.SeedCoBanAsync(db);
        var khaDungSvc = new KhaDungService(db);
        var spSvc = new SanPhamService(db, khaDungSvc);

        var list = await spSvc.TimKiemAsync(new TimKiemSanPhamRequest { TuKhoa = "Lều" });
        Assert.True(list.ThanhCong);
        Assert.Single(list.DuLieu!.Items);

        var detail = await spSvc.LayChiTietAsync(seed.SanPham.MaSanPham, new TimKiemSanPhamRequest
        {
            GioNhan = DateTime.UtcNow.AddDays(1),
            GioTra = DateTime.UtcNow.AddDays(3)
        });
        Assert.True(detail.ThanhCong);
        Assert.Equal(2, detail.DuLieu!.SoLuongKhaDung);
    }

    [Fact]
    public async Task UC2_4_ThemBoDoVaoGio_QuaGioThueService_TraVeGioThueVaBaoGia()
    {
        await using var db = TestDbFactory.CreateDb();
        var seed = await TestHelpers.SeedCoBanAsync(db);
        var khaDungSvc = new KhaDungService(db);
        var kmSvc = new KhuyenMaiService(db);
        var baoGiaSvc = new BaoGiaService();
        var gioSvc = new GioThueService(db, baoGiaSvc, kmSvc, khaDungSvc);

        var gioNhan = DateTime.UtcNow.AddDays(2);
        var gioTra = DateTime.UtcNow.AddDays(4);

        var res = await gioSvc.ThemBoDoAsync(seed.KhachTk.MaTaiKhoan, new ThemBoDoRequest
        {
            GioNhan = gioNhan,
            GioTra = gioTra,
            CacDong = new List<DongThemBoDoRequest>
            {
                new() { MaSanPham = seed.SanPham.MaSanPham, SoLuong = 2 }
            }
        });

        Assert.NotNull(res);
        Assert.Single(res.ChiTiet);
        Assert.Equal(2, res.ChiTiet[0].SoLuong);
        Assert.NotNull(res.BaoGia);
        Assert.True(res.BaoGia!.TongTienThueTruocGiam > 0);
    }
}
