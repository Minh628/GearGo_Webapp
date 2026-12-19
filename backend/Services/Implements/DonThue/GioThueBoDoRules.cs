using GearGo.Exceptions;
using GearGo.Models.DTOs.GioThue;

namespace GearGo.Services.Implements.DonThue;

public enum CheDoXungDotLich
{
    BaoXungDot = 0,
    ThayThe = 1,
    GiuHienTai = 2
}

public sealed record DongBoDoGop(long MaSanPham, int SoLuong);

public sealed record KetQuaChuanHoaBoDo(
    IReadOnlyList<DongBoDoGop> CacDongGop,
    CheDoXungDotLich CheDoXungDotLich);

public sealed record KetQuaLichBoDo(DateTime? GioNhan, DateTime? GioTra);

/// <summary>
/// Pure Core (0 I/O) xử lý bất biến khi thêm bộ đồ vào giỏ thuê:
/// chuẩn hóa + gộp dòng trùng mã sản phẩm, giải quyết xung đột lịch và kiểm đủ tồn kho nguyên tử.
/// </summary>
public static class GioThueBoDoRules
{
    public const int SoDongToiDa = 50;
    public const int SoLuongToiDaMoiDong = 99;

    public static KetQuaChuanHoaBoDo ChuanHoaVaGopCacDong(ThemBoDoRequest? req)
    {
        if (req == null || req.CacDong == null || req.CacDong.Count == 0)
            throw new DuLieuKhongHopLeException("DAU_VAO_KHONG_HOP_LE", "Danh sách sản phẩm thêm vào giỏ không được rỗng.");

        if (req.CacDong.Count > SoDongToiDa)
            throw new DuLieuKhongHopLeException("DAU_VAO_KHONG_HOP_LE", $"Mỗi lần thêm bộ đồ chỉ chấp nhận tối đa {SoDongToiDa} dòng sản phẩm.");

        // Nếu gửi lịch thì bắt buộc đủ cả cặp GioNhan/GioTra và GioTra > GioNhan
        if (req.GioNhan.HasValue != req.GioTra.HasValue)
            throw new DuLieuKhongHopLeException("THOI_GIAN_SAI", "Giờ nhận và giờ trả phải được cung cấp đầy đủ cùng nhau.");

        if (req.GioNhan.HasValue && req.GioTra.HasValue && req.GioTra.Value <= req.GioNhan.Value)
            throw new DuLieuKhongHopLeException("THOI_GIAN_SAI", "Giờ trả phải sau giờ nhận.");

        var cheDo = PhanTichCheDoXungDot(req.XuLyXungDotLich);

        // Gộp trùng MaSanPham ngay từ đầu để tránh lọt giới hạn tồn kho khi client tách 1 SP ra nhiều dòng
        var thuTu = new List<long>();
        var tongTheoSp = new Dictionary<long, int>();

        foreach (var dong in req.CacDong)
        {
            if (dong == null || dong.MaSanPham <= 0)
                throw new DuLieuKhongHopLeException("DAU_VAO_KHONG_HOP_LE", "Mã sản phẩm trong bộ đồ phải lớn hơn 0.");

            if (dong.SoLuong < 1 || dong.SoLuong > SoLuongToiDaMoiDong)
                throw new DuLieuKhongHopLeException("DAU_VAO_KHONG_HOP_LE", $"Số lượng mỗi dòng phải từ 1 đến {SoLuongToiDaMoiDong}.");

            if (tongTheoSp.TryGetValue(dong.MaSanPham, out var hienTai))
            {
                tongTheoSp[dong.MaSanPham] = checked(hienTai + dong.SoLuong);
            }
            else
            {
                thuTu.Add(dong.MaSanPham);
                tongTheoSp[dong.MaSanPham] = dong.SoLuong;
            }
        }

        var cacDongGop = thuTu.Select(id => new DongBoDoGop(id, tongTheoSp[id])).ToList();
        return new KetQuaChuanHoaBoDo(cacDongGop, cheDo);
    }

    public static KetQuaLichBoDo GiaiQuyetLichGio(
        DateTime? gioNhanHienTai,
        DateTime? gioTraHienTai,
        DateTime? gioNhanMoi,
        DateTime? gioTraMoi,
        CheDoXungDotLich cheDo)
    {
        if (!gioNhanMoi.HasValue || !gioTraMoi.HasValue)
            return new KetQuaLichBoDo(gioNhanHienTai, gioTraHienTai);

        if (!gioNhanHienTai.HasValue || !gioTraHienTai.HasValue)
            return new KetQuaLichBoDo(gioNhanMoi, gioTraMoi);

        if (!LaKhacLich(gioNhanHienTai.Value, gioNhanMoi.Value) &&
            !LaKhacLich(gioTraHienTai.Value, gioTraMoi.Value))
        {
            return new KetQuaLichBoDo(gioNhanHienTai, gioTraHienTai);
        }

        return cheDo switch
        {
            CheDoXungDotLich.GiuHienTai => new KetQuaLichBoDo(gioNhanHienTai, gioTraHienTai),
            CheDoXungDotLich.ThayThe => new KetQuaLichBoDo(gioNhanMoi, gioTraMoi),
            _ => throw new XungDotDuLieuException(
                "NGAY_GIO_KHAC_GIO_HIEN_TAI",
                "Thời gian thuê của bộ đồ khác với thời gian hiện tại trong giỏ hàng. Vui lòng xác nhận lựa chọn lịch chung.")
        };
    }

    public static void KiemTraDuKhaDung(
        IReadOnlyList<DongBoDoGop> cacDongGop,
        IReadOnlyDictionary<long, int> soLuongTrongGio,
        IReadOnlyDictionary<long, int> khaDungMap)
    {
        foreach (var dong in cacDongGop)
        {
            var available = khaDungMap.TryGetValue(dong.MaSanPham, out var kd) ? kd : 0;
            var existing = soLuongTrongGio.TryGetValue(dong.MaSanPham, out var sl) ? sl : 0;
            var tongCan = checked(existing + dong.SoLuong);

            if (available < tongCan)
            {
                throw new XungDotDuLieuException(
                    "BO_DO_KHONG_CON_PHU_HOP",
                    $"Sản phẩm mã {dong.MaSanPham} không còn đủ số lượng khả dụng (chỉ còn {available}, yêu cầu {tongCan}). Không thể thêm dở dang.");
            }
        }
    }

    private static CheDoXungDotLich PhanTichCheDoXungDot(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
            return CheDoXungDotLich.BaoXungDot;

        if (string.Equals(raw.Trim(), "ThayThe", StringComparison.OrdinalIgnoreCase))
            return CheDoXungDotLich.ThayThe;

        if (string.Equals(raw.Trim(), "GiuHienTai", StringComparison.OrdinalIgnoreCase))
            return CheDoXungDotLich.GiuHienTai;

        throw new DuLieuKhongHopLeException(
            "DAU_VAO_KHONG_HOP_LE",
            "XuLyXungDotLich chỉ chấp nhận null, 'ThayThe' hoặc 'GiuHienTai'.");
    }

    // So sánh mốc thời gian với dung sai 1ms để tránh false-positive do làm tròn microsecond của PostgreSQL timestamptz
    private static bool LaKhacLich(DateTime a, DateTime b)
    {
        var ua = a.Kind == DateTimeKind.Local ? a.ToUniversalTime() : a;
        var ub = b.Kind == DateTimeKind.Local ? b.ToUniversalTime() : b;
        return Math.Abs((ua - ub).TotalMilliseconds) >= 1.0;
    }
}
