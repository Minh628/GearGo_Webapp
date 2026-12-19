using System.ComponentModel.DataAnnotations;

namespace GearGo.Models.DTOs.GioThue
{
    public class ThemVaoGioRequest
    {
        [Required]
        public long MaSanPham { get; set; }
        
        [Required]
        [Range(1, int.MaxValue, ErrorMessage = "Số lượng phải là số nguyên dương")]
        public int SoLuong { get; set; }
    }

    public class CapNhatSoLuongRequest
    {
        [Required]
        [Range(1, int.MaxValue, ErrorMessage = "Số lượng phải là số nguyên dương")]
        public int SoLuongMoi { get; set; }
    }

    public class DatThoiGianRequest
    {
        [Required]
        public DateTime GioNhan { get; set; }
        
        [Required]
        public DateTime GioTra { get; set; }
    }

    public class ApKhuyenMaiRequest
    {
        [Required]
        public string MaGiamGia { get; set; } = string.Empty;
    }

    public class ThemBoDoRequest
    {
        [Required(ErrorMessage = "Danh sách sản phẩm thêm vào giỏ là bắt buộc")]
        [MinLength(1, ErrorMessage = "Danh sách sản phẩm thêm vào giỏ phải có ít nhất 1 dòng")]
        [MaxLength(50, ErrorMessage = "Tối đa 50 dòng sản phẩm mỗi lần thêm bộ đồ")]
        public List<DongThemBoDoRequest> CacDong { get; set; } = new();

        public DateTime? GioNhan { get; set; }
        public DateTime? GioTra { get; set; }

        /// <summary>
        /// Allowlist: null | "ThayThe" | "GiuHienTai"
        /// </summary>
        public string? XuLyXungDotLich { get; set; }
    }

    public class DongThemBoDoRequest
    {
        [Required]
        [Range(1, long.MaxValue, ErrorMessage = "Mã sản phẩm phải lớn hơn 0")]
        public long MaSanPham { get; set; }

        [Required]
        [Range(1, 99, ErrorMessage = "Số lượng mỗi dòng phải từ 1 đến 99")]
        public int SoLuong { get; set; }
    }
}