using GearGo.Exceptions;
using GearGo.Models.DTOs.Admin;
using GearGo.Models.DTOs.BaoTri;
using GearGo.Models.DTOs.Kho;
using GearGo.Services.Implements.Kho;
using GearGo.Services.Implements.NoiDung;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace GearGo.Tests;

/// <summary>
/// Kiểm thử Phân hệ 6: Quản lý sản phẩm và thiết bị (UC6.1 – UC6.15).
/// </summary>
public class PhanHe6_SanPhamThietBiKhoBaoTriTests
{
    [Fact]
    public async Task UC6_1_Den_UC6_13_DanhMuc_Kho_BaoTri_NghiemThu()
    {
        await using var db = TestDbFactory.CreateDb();
        var seed = await TestHelpers.SeedCoBanAsync(db);

        // UC6.1: Thêm danh mục
        var adminDmSvc = new AdminDanhMucService(db);
        var dmCreated = await adminDmSvc.TaoMoiAsync(new TaoDanhMucRequest { TenDanhMuc = "Bếp dã ngoại", ThuTuHienThi = 2 });
        Assert.NotNull(dmCreated);

        // UC6.10: Tổng quan kho & tìm thiết bị
        var khaDungSvc = new KhaDungService(db);
        var khoSvc = new KhoService(db, khaDungSvc, NullLogger<KhoService>.Instance);
        var tongQuan = await khoSvc.LayTongQuanKhoAsync(new LocKhoRequest(), seed.AdminTk.MaTaiKhoan, laAdmin: true);
        Assert.True(tongQuan.ThanhCong);

        // UC6.12 - UC6.13: Lập phiếu bảo trì và nghiệm thu hoàn thành
        var conflictDetector = new DeviceConflictDetector(db);
        var baoTriSvc = new BaoTriService(db, conflictDetector, NullLogger<BaoTriService>.Instance);

        var lapPhieu = await baoTriSvc.LapPhieuAsync(new LapBaoTriRequest
        {
            MaThietBi = seed.ThietBi1.MaThietBi,
            LoaiXuLy = "SuaChua",
            MoTaLoi = "Rách nhẹ khóa kéo",
            MucDo = "Nhe"
        }, seed.AdminTk.MaTaiKhoan);
        Assert.True(lapPhieu.ThanhCong);

        var phanCong = await baoTriSvc.PhanCongXuLyAsync(
            lapPhieu.DuLieu!.MaPhieuBaoTri,
            new PhanCongBaoTriRequest { MaNguoiXuLy = seed.StaffNv.MaNhanVien },
            seed.AdminTk.MaTaiKhoan);
        Assert.True(phanCong.ThanhCong);

        var tienDo = await baoTriSvc.CapNhatTienDoAsync(
            lapPhieu.DuLieu.MaPhieuBaoTri,
            new CapNhatTienDoRequest { KetQua = "Đã khâu lại khóa kéo", ChiPhi = 50000m },
            seed.StaffTk.MaTaiKhoan);
        Assert.True(tienDo.ThanhCong);

        var guiKt = await baoTriSvc.GuiKiemTraAsync(lapPhieu.DuLieu.MaPhieuBaoTri, seed.StaffTk.MaTaiKhoan);
        Assert.True(guiKt.ThanhCong);

        var nghiemThu = await baoTriSvc.XacNhanHoanThanhAsync(
            lapPhieu.DuLieu.MaPhieuBaoTri,
            new XacNhanBaoTriRequest { KetQuaKiemTra = "Đạt chuẩn sử dụng lại" },
            seed.AdminTk.MaTaiKhoan);
        Assert.True(nghiemThu.ThanhCong);
    }

    [Fact]
    public async Task Task01_DanhMucHinhAnh_TaoCapNhatXoaVaChanUrlDocHai()
    {
        await using var db = TestDbFactory.CreateDb();
        var adminDmSvc = new AdminDanhMucService(db);
        var publicDmSvc = new DanhMucService(db);

        // Chặn XSS/SSRF ở tầng Service khi tạo danh mục
        var exCreate = await Assert.ThrowsAsync<DuLieuKhongHopLeException>(() =>
            adminDmSvc.TaoMoiAsync(new TaoDanhMucRequest
            {
                TenDanhMuc = "Danh mục XSS",
                HinhAnh = "javascript:alert(1)"
            }));
        Assert.Equal("HINH_ANH_KHONG_HOP_LE", exCreate.MaLoi);

        // Tạo mới với đường dẫn upload nội bộ hợp lệ
        var created = (GearGo.Models.Entities.DanhMucSanPham)await adminDmSvc.TaoMoiAsync(new TaoDanhMucRequest
        {
            TenDanhMuc = "Phụ kiện Glamping",
            ThuTuHienThi = 10,
            TrangThai = "HienThi",
            HinhAnh = "  /uploads/categories/glamping.png  "
        });
        Assert.Equal("/uploads/categories/glamping.png", created.HinhAnh);

        // Public DanhMucService trả đủ HinhAnh ở cả LayCayDanhMucAsync & LayChiTietAsync
        var tree = await publicDmSvc.LayCayDanhMucAsync();
        Assert.True(tree.ThanhCong);
        Assert.Contains(tree.DuLieu!, d => d.MaDanhMuc == created.MaDanhMuc && d.HinhAnh == "/uploads/categories/glamping.png");

        var detail = await publicDmSvc.LayChiTietAsync(created.MaDanhMuc);
        Assert.True(detail.ThanhCong);
        Assert.Equal("/uploads/categories/glamping.png", detail.DuLieu!.HinhAnh);

        // Cập nhật sang HTTPS public hợp lệ, rồi xóa ảnh (chuỗi rỗng -> null)
        var updated = (GearGo.Models.Entities.DanhMucSanPham)await adminDmSvc.CapNhatAsync(created.MaDanhMuc, new CapNhatDanhMucRequest
        {
            TenDanhMuc = "Phụ kiện Glamping",
            ThuTuHienThi = 10,
            TrangThai = "HienThi",
            HinhAnh = "https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?w=600"
        });
        Assert.Equal("https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?w=600", updated.HinhAnh);

        var cleared = (GearGo.Models.Entities.DanhMucSanPham)await adminDmSvc.CapNhatAsync(created.MaDanhMuc, new CapNhatDanhMucRequest
        {
            TenDanhMuc = "Phụ kiện Glamping",
            ThuTuHienThi = 10,
            TrangThai = "HienThi",
            HinhAnh = "   "
        });
        Assert.Null(cleared.HinhAnh);
    }
}
