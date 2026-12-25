using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using GearGo.Exceptions;
using GearGo.Models.DTOs.Chatbot;

namespace GearGo.Helpers;

/// <summary>Bản ghi sản phẩm phẳng truyền vào Pure Core để lọc/sắp xếp không phụ thuộc EF Core.</summary>
public sealed record ChatbotCatalogCandidate(
    long MaSanPham, string TenSanPham, string TenDanhMuc, string? ThuongHieu,
    int? SucChua, decimal GiaThueMoiNgay, decimal MucCocMoiThietBi, string? MoTa, string? ThongSo);

/// <summary>Tham số tìm kiếm sau khi đã validate biên & chuẩn hóa (Parse, Don't Validate).</summary>
public sealed record NormalizedCatalogQuery(
    string KeywordNormalized, string CategoryNormalized, decimal? MinPrice, decimal? MaxPrice,
    bool MaxPriceExclusive, int? Capacity, string SortBy, string? FromDate, string? ToDate,
    bool? OnlyAvailable, int Limit);

/// <summary>Kết quả quy đổi khoảng ngày thuê giờ Việt Nam (UTC+7) sang UTC cho KhaDungService.</summary>
public sealed record VietnamRentalWindowResult(
    string DateStatus, DateTime? GioNhanUtc, DateTime? GioTraUtc, string? DateWarning);

/// <summary>
/// Pure Core (0 I/O) phục vụ Chatbot Hybrid Live Catalog:
/// - So sánh API key hằng thời gian fail-closed.
/// - Bỏ dấu tiếng Việt độc lập Postgres extension.
/// - Quy đổi ngày VN (08:00–18:00, tự dời hôm nay now+15p, chặn quá khứ &amp; &gt; 30 ngày).
/// - Lọc giá decimal, sức chứa &gt;= capacity ưu tiên sát nhất, và sắp xếp allowlist.
/// </summary>
public static class ChatbotCatalogFilterCore
{
    private const int MaxDateRangeDays = 30;
    private const int DefaultLimit = 6;
    private const int MaxLimit = 8;
    private static readonly TimeSpan VietnamOffset = TimeSpan.FromHours(7);

    private static readonly HashSet<string> AllowedSortBy = new(StringComparer.OrdinalIgnoreCase)
    {
        "relevance",
        "newest",
        "price_asc",
        "price_desc"
    };

    private static readonly Regex MarkdownImageRegex = new(@"!\[[^\]]*\]\([^)]*\)", RegexOptions.Compiled);
    private static readonly Regex HtmlTagRegex = new(@"<[^>]+>", RegexOptions.Compiled);
    private static readonly Regex MultiWhitespaceRegex = new(@"\s+", RegexOptions.Compiled);

    /// <summary>
    /// Xác thực API key nội bộ theo nguyên tắc Fail-Closed + hằng thời gian (chống timing attack).
    /// Nếu server chưa cấu hình key hoặc client gửi rỗng đều từ chối.
    /// </summary>
    public static bool IsApiKeyAuthorized(string? configuredKey, string? providedKey)
    {
        if (string.IsNullOrWhiteSpace(configuredKey) || string.IsNullOrWhiteSpace(providedKey))
            return false;

        var expectedBytes = Encoding.UTF8.GetBytes(configuredKey.Trim());
        var actualBytes = Encoding.UTF8.GetBytes(providedKey.Trim());
        return expectedBytes.Length == actualBytes.Length
            && CryptographicOperations.FixedTimeEquals(expectedBytes, actualBytes);
    }

    /// <summary>
    /// Chuẩn hóa chuỗi tiếng Việt về dạng không dấu chữ thường để lọc chính xác mọi kiểu gõ (có/không dấu).
    /// Chữ đ/Đ không tách được bằng FormD nên phải quy đổi tường minh trước khi bỏ dấu.
    /// </summary>
    public static string NormalizeVietnamese(string? input)
    {
        if (string.IsNullOrWhiteSpace(input))
            return string.Empty;

        var replaced = input
            .Normalize(NormalizationForm.FormKC)
            .Replace('đ', 'd')
            .Replace('Đ', 'D')
            .Normalize(NormalizationForm.FormD);

        var sb = new StringBuilder(replaced.Length);
        foreach (var ch in replaced)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(ch) != UnicodeCategory.NonSpacingMark)
                sb.Append(char.ToLowerInvariant(ch));
        }

        return MultiWhitespaceRegex.Replace(sb.ToString(), " ").Trim();
    }

    /// <summary>
    /// Cắt gọn và làm sạch mô tả sản phẩm trước khi đưa vào prompt LLM (chặn tag XML/HTML giả mạo).
    /// </summary>
    public static string? SanitizeShortDescription(string? raw, int maxLength = 180)
    {
        if (string.IsNullOrWhiteSpace(raw))
            return null;

        var cleaned = MarkdownImageRegex.Replace(raw, string.Empty);
        cleaned = HtmlTagRegex.Replace(cleaned, " ");
        cleaned = MultiWhitespaceRegex.Replace(cleaned, " ").Trim();
        if (cleaned.Length == 0)
            return null;

        return cleaned.Length <= maxLength
            ? cleaned
            : cleaned[..(maxLength - 1)].TrimEnd() + "…";
    }

    public static NormalizedCatalogQuery ParseAndValidateQuery(ChatbotCatalogSearchRequest? req)
    {
        req ??= new ChatbotCatalogSearchRequest();

        if (req.MinPrice is < 0m)
            throw new DuLieuKhongHopLeException("CHAT_FILTER_KHONG_HOP_LE", "Giá tối thiểu không được âm.");
        if (req.MaxPrice is < 0m)
            throw new DuLieuKhongHopLeException("CHAT_FILTER_KHONG_HOP_LE", "Giá tối đa không được âm.");
        if (req.MinPrice.HasValue && req.MaxPrice.HasValue && req.MinPrice.Value > req.MaxPrice.Value)
            throw new DuLieuKhongHopLeException("CHAT_FILTER_KHONG_HOP_LE", "Giá tối thiểu không được lớn hơn giá tối đa.");
        if (req.Capacity.HasValue && (req.Capacity.Value < 1 || req.Capacity.Value > 50))
            throw new DuLieuKhongHopLeException("CHAT_FILTER_KHONG_HOP_LE", "Sức chứa phải nằm trong khoảng 1 đến 50 người.");

        var sortBy = string.IsNullOrWhiteSpace(req.SortBy) ? "relevance" : req.SortBy.Trim().ToLowerInvariant();
        if (!AllowedSortBy.Contains(sortBy))
            throw new DuLieuKhongHopLeException("CHAT_FILTER_KHONG_HOP_LE", "Kiểu sắp xếp không hợp lệ.");

        var rawKeyword = (req.Keyword ?? string.Empty).Trim();
        if (rawKeyword.Length > 100) rawKeyword = rawKeyword[..100];
        var rawCategory = (req.Category ?? string.Empty).Trim();
        if (rawCategory.Length > 100) rawCategory = rawCategory[..100];

        var limit = Math.Clamp(req.Limit ?? DefaultLimit, 1, MaxLimit);

        return new NormalizedCatalogQuery(
            KeywordNormalized: NormalizeVietnamese(rawKeyword),
            CategoryNormalized: NormalizeVietnamese(rawCategory),
            MinPrice: req.MinPrice,
            MaxPrice: req.MaxPrice,
            MaxPriceExclusive: req.MaxPriceExclusive,
            Capacity: req.Capacity,
            SortBy: sortBy,
            FromDate: string.IsNullOrWhiteSpace(req.FromDate) ? null : req.FromDate.Trim(),
            ToDate: string.IsNullOrWhiteSpace(req.ToDate) ? null : req.ToDate.Trim(),
            OnlyAvailable: req.OnlyAvailable,
            Limit: limit);
    }

    /// <summary>
    /// Quy đổi ngày khách hỏi theo giờ Việt Nam (08:00 nhận → 18:00 trả) sang UTC cho KhaDungService.
    /// Lý do dời giờ hôm nay lên now+15p: KhaDungService trả 0 ngay lập tức nếu gioNhan &lt; UtcNow - 5 phút.
    /// </summary>
    public static VietnamRentalWindowResult ResolveVietnamRentalWindow(
        string? fromDateRaw,
        string? toDateRaw,
        DateTime nowUtc)
    {
        var hasFrom = !string.IsNullOrWhiteSpace(fromDateRaw);
        var hasTo = !string.IsNullOrWhiteSpace(toDateRaw);
        if (!hasFrom && !hasTo)
            return new VietnamRentalWindowResult("none", null, null, null);

        var startRaw = hasFrom ? fromDateRaw!.Trim() : toDateRaw!.Trim();
        var endRaw = hasTo ? toDateRaw!.Trim() : fromDateRaw!.Trim();

        if (!DateOnly.TryParseExact(startRaw, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var fromDate) ||
            !DateOnly.TryParseExact(endRaw, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var toDate))
        {
            throw new DuLieuKhongHopLeException("CHAT_FILTER_KHONG_HOP_LE", "Định dạng ngày không hợp lệ (cần yyyy-MM-dd).");
        }

        if (toDate < fromDate)
            throw new DuLieuKhongHopLeException("CHAT_FILTER_KHONG_HOP_LE", "Ngày trả phải lớn hơn hoặc bằng ngày nhận.");

        if (toDate.DayNumber - fromDate.DayNumber > MaxDateRangeDays)
            throw new DuLieuKhongHopLeException("CHAT_DATE_RANGE_TOO_LARGE", "Khoảng ngày kiểm tra tồn kho tối đa là 30 ngày.");

        var normalizedNowUtc = DateTime.SpecifyKind(nowUtc, DateTimeKind.Utc);
        var fromUtc = new DateTimeOffset(fromDate.Year, fromDate.Month, fromDate.Day, 8, 0, 0, VietnamOffset).UtcDateTime;
        var toUtc = new DateTimeOffset(toDate.Year, toDate.Month, toDate.Day, 18, 0, 0, VietnamOffset).UtcDateTime;

        if (toUtc <= normalizedNowUtc)
        {
            return new VietnamRentalWindowResult(
                "past_date",
                null,
                null,
                "Khoảng ngày yêu cầu đã qua trong quá khứ. Vui lòng chọn ngày nhận và trả ở tương lai.");
        }

        if (fromUtc < normalizedNowUtc)
        {
            var adjustedFromUtc = normalizedNowUtc.AddMinutes(15);
            if (adjustedFromUtc >= toUtc)
            {
                return new VietnamRentalWindowResult(
                    "past_date",
                    null,
                    null,
                    "Thời điểm thuê hôm nay đã quá sát giờ trả (18:00). Vui lòng chọn từ ngày mai hoặc ngày khác trong tương lai.");
            }

            return new VietnamRentalWindowResult(
                "adjusted_today",
                adjustedFromUtc,
                toUtc,
                "Đã tự động điều chỉnh giờ nhận hôm nay từ hiện tại + 15 phút để kiểm tra tồn kho chính xác.");
        }

        return new VietnamRentalWindowResult("valid", fromUtc, toUtc, null);
    }

    public static IReadOnlyList<ChatbotCatalogCandidate> FilterAndSortProducts(
        IReadOnlyList<ChatbotCatalogCandidate> candidates,
        NormalizedCatalogQuery query)
    {
        var keywordTokens = SplitTokens(query.KeywordNormalized);
        var categoryTokens = SplitTokens(query.CategoryNormalized);

        var scored = new List<(ChatbotCatalogCandidate Item, int Score)>(candidates.Count);
        foreach (var item in candidates)
        {
            if (query.MinPrice.HasValue && item.GiaThueMoiNgay < query.MinPrice.Value)
                continue;

            if (query.MaxPrice.HasValue)
            {
                var violatesMax = query.MaxPriceExclusive
                    ? item.GiaThueMoiNgay >= query.MaxPrice.Value
                    : item.GiaThueMoiNgay > query.MaxPrice.Value;
                if (violatesMax)
                    continue;
            }

            if (query.Capacity.HasValue && (!item.SucChua.HasValue || item.SucChua.Value < query.Capacity.Value))
                continue;

            var normName = NormalizeVietnamese(item.TenSanPham);
            var normCat = NormalizeVietnamese(item.TenDanhMuc);
            var normBrand = NormalizeVietnamese(item.ThuongHieu);
            var normDesc = NormalizeVietnamese(item.MoTa);
            var normSpec = NormalizeVietnamese(item.ThongSo);

            if (categoryTokens.Length > 0 && !categoryTokens.All(tok => normCat.Contains(tok, StringComparison.Ordinal)))
                continue;

            var score = 0;
            if (keywordTokens.Length > 0)
            {
                var combined = $"{normName} {normCat} {normBrand} {normDesc} {normSpec}";
                if (!keywordTokens.All(tok => combined.Contains(tok, StringComparison.Ordinal)))
                    continue;

                if (normName.Contains(query.KeywordNormalized, StringComparison.Ordinal)) score += 30;
                if (normCat.Contains(query.KeywordNormalized, StringComparison.Ordinal)) score += 15;
                score += keywordTokens.Count(tok => normName.Contains(tok, StringComparison.Ordinal)) * 10;
                score += keywordTokens.Count(tok => normCat.Contains(tok, StringComparison.Ordinal)) * 5;
            }

            scored.Add((item, score));
        }

        IEnumerable<(ChatbotCatalogCandidate Item, int Score)> ordered = query.SortBy switch
        {
            "newest" => scored.OrderByDescending(x => x.Item.MaSanPham),
            "price_asc" => scored.OrderBy(x => x.Item.GiaThueMoiNgay).ThenByDescending(x => x.Item.MaSanPham),
            "price_desc" => scored.OrderByDescending(x => x.Item.GiaThueMoiNgay).ThenByDescending(x => x.Item.MaSanPham),
            _ => query.Capacity.HasValue
                // Khi lọc theo sức chứa, ưu tiên sản phẩm có sức chứa sát nhất rồi mới tới điểm khớp & mới nhất
                ? scored.OrderBy(x => x.Item.SucChua ?? int.MaxValue).ThenByDescending(x => x.Score).ThenByDescending(x => x.Item.MaSanPham)
                : scored.OrderByDescending(x => x.Score).ThenByDescending(x => x.Item.MaSanPham)
        };

        return ordered.Select(x => x.Item).ToList();
    }

    public static bool ShouldSuggestCombos(NormalizedCatalogQuery query)
        => query.KeywordNormalized.Contains("combo", StringComparison.Ordinal)
           || query.CategoryNormalized.Contains("combo", StringComparison.Ordinal)
           || query.KeywordNormalized.Contains("tron goi", StringComparison.Ordinal);

    private static string[] SplitTokens(string normalized)
        => string.IsNullOrEmpty(normalized)
            ? Array.Empty<string>()
            : normalized.Split(' ', StringSplitOptions.RemoveEmptyEntries);
}
