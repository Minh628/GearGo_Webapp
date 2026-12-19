using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace GearGo.Helpers;

/// <summary>
/// Pure Core (0 I/O) bảo vệ lớp biên Chatbot AI khỏi Prompt Injection, Unicode/ASCII Smuggling (SEC-01),
/// Markdown-Image Zero-Click Exfil & HTML/XSS Injection (SEC-02) và rò rỉ cấu hình nội bộ (SEC-05).
/// </summary>
public static partial class PromptInjectionGuard
{
    public const int MaxReplyLength = 2000;

    private static readonly Regex SessionIdRegex = CreateSessionIdRegex();
    private static readonly Regex WhitespaceRegex = CreateWhitespaceRegex();
    private static readonly Regex MarkdownImageRegex = CreateMarkdownImageRegex();
    private static readonly Regex MarkdownLinkRegex = CreateMarkdownLinkRegex();
    private static readonly Regex ScriptOrStyleBlockRegex = CreateScriptOrStyleBlockRegex();
    private static readonly Regex HtmlTagRegex = CreateHtmlTagRegex();
    private static readonly Regex ExternalUrlRegex = CreateExternalUrlRegex();
    private static readonly Regex DangerousSchemeRegex = CreateDangerousSchemeRegex();

    // Các mẫu tấn công Prompt Injection đa ngôn ngữ (EN + VI đã chuẩn hóa không dấu)
    private static readonly Regex[] InjectionPatterns =
    [
        CreateRoleOverrideEnRegex(),
        CreateRoleOverrideViRegex(),
        CreateSystemPromptLeakEnRegex(),
        CreateSystemPromptLeakViRegex(),
        CreateDelimiterHijackRegex(),
        CreatePersonaJailbreakRegex(),
        CreateSecretExfilRegex()
    ];

    // Lớp phòng thủ thứ hai ở đầu ra: chặn trả về chuỗi cấu hình nội bộ nếu LLM vô tình phản chiếu
    private static readonly string[] ForbiddenOutputMarkers =
    [
        "GEMINI_API_KEY",
        "CHATBOT_N8N_API_KEY",
        "X-N8N-API-KEY",
        "N8N_ENCRYPTION_KEY",
        "PGVECTOR_PASSWORD",
        "ConnectionStrings",
        "DefaultConnection",
        "workflow_chatbot_rag_gemini",
        "workflow_rag_ingest_geargo",
        "GearGoSecretKey",
        "geargo-pgvector"
    ];

    // Chỉ cho phép giữ lại đường dẫn nội bộ công khai của GearGo trong markdown link
    private static readonly string[] AllowedInternalPrefixes =
    [
        "/products/",
        "/combos",
        "/catalog",
        "/cart",
        "/chinh-sach"
    ];

    /// <summary>Kiểm tra sessionId theo allowlist chặt ^[a-zA-Z0-9_-]{8,64}$ (chặn path traversal / key injection).</summary>
    public static bool IsValidSessionId(string? sessionId)
        => !string.IsNullOrEmpty(sessionId) && SessionIdRegex.IsMatch(sessionId);

    /// <summary>
    /// [SEC-01] Chuẩn hóa NFKC và xóa toàn bộ ký tự ẩn Unicode Tag (U+E0000–U+E007F),
    /// zero-width, bidi override/isolate và control chars trước khi chạy regex hoặc gửi tới LLM.
    /// </summary>
    public static string SanitizeInput(string? raw)
    {
        if (string.IsNullOrEmpty(raw))
            return string.Empty;

        // Xóa ký tự smuggling trước NFKC để tránh kết hợp ẩn, rồi NFKC và lọc lại lần hai.
        var preStripped = StripHiddenAndControlRunes(raw);
        var normalized = preStripped.Normalize(NormalizationForm.FormKC);
        var postStripped = StripHiddenAndControlRunes(normalized);

        return WhitespaceRegex.Replace(postStripped, " ").Trim();
    }

    /// <summary>
    /// Phát hiện dấu hiệu prompt injection / role override / delimiter hijack / system prompt extraction.
    /// Đầu vào nên đi qua <see cref="SanitizeInput"/> trước; hàm vẫn tự chuẩn hóa để an toàn khi gọi độc lập.
    /// </summary>
    public static bool IsSuspiciousInjection(string? normalizedInput)
    {
        var clean = SanitizeInput(normalizedInput);
        if (string.IsNullOrEmpty(clean))
            return false;

        var folded = RemoveVietnameseDiacritics(clean).ToLowerInvariant();
        foreach (var pattern in InjectionPatterns)
        {
            if (pattern.IsMatch(clean) || pattern.IsMatch(folded))
                return true;
        }

        return false;
    }

    /// <summary>
    /// [SEC-02 & SEC-05] Làm sạch phản hồi từ n8n/LLM:
    /// xóa markdown image ![alt](url), thẻ HTML/script, URL ngoài allowlist và chặn rò rỉ chuỗi nội bộ.
    /// </summary>
    public static string SanitizeOutput(string? rawReply)
    {
        if (string.IsNullOrWhiteSpace(rawReply))
            return string.Empty;

        var cleaned = StripHiddenAndControlRunes(rawReply.Normalize(NormalizationForm.FormKC));

        // 1. Xóa sạch markdown image để chặn zero-click exfiltration qua ảnh ngoài
        cleaned = MarkdownImageRegex.Replace(cleaned, string.Empty);

        // 2. Xóa hoàn toàn block <script>/<style> và mọi thẻ HTML
        cleaned = ScriptOrStyleBlockRegex.Replace(cleaned, string.Empty);
        cleaned = HtmlTagRegex.Replace(cleaned, string.Empty);

        // 3. Với markdown link [label](url): chỉ giữ URL nếu thuộc đường dẫn nội bộ allowlist
        cleaned = MarkdownLinkRegex.Replace(cleaned, match =>
        {
            var label = match.Groups[1].Value.Trim();
            var url = match.Groups[2].Value.Trim();
            if (IsAllowedInternalPath(url))
                return string.IsNullOrEmpty(label) ? url : $"{label} ({url})";
            return label;
        });

        // 4. Loại bỏ URL http/https ngoài và scheme nguy hiểm (javascript:, data:, vbscript:)
        cleaned = ExternalUrlRegex.Replace(cleaned, string.Empty);
        cleaned = DangerousSchemeRegex.Replace(cleaned, string.Empty);

        // 5. Phòng thủ lớp hai [SEC-05]: nếu phát hiện từ khóa cấu hình/secret nội bộ thì hủy nội dung
        foreach (var marker in ForbiddenOutputMarkers)
        {
            if (cleaned.Contains(marker, StringComparison.OrdinalIgnoreCase))
                return string.Empty;
        }

        // Gọn khoảng trắng nhưng giữ xuống dòng hợp lý để plain-text dễ đọc
        var lines = cleaned.Split('\n')
            .Select(line => WhitespaceRegex.Replace(line, " ").Trim())
            .Where(line => line.Length > 0);
        var finalReply = string.Join('\n', lines).Trim();

        if (finalReply.Length > MaxReplyLength)
            finalReply = finalReply[..MaxReplyLength].TrimEnd();

        return finalReply;
    }

    private static string StripHiddenAndControlRunes(string input)
    {
        var sb = new StringBuilder(input.Length);
        foreach (var rune in input.EnumerateRunes())
        {
            var cp = rune.Value;

            // Khối Unicode Tag U+E0000–U+E007F (ASCII smuggling phổ biến lách filter)
            if (cp is >= 0xE0000 and <= 0xE007F)
                continue;

            // Zero-width, BOM, soft hyphen, word joiner, invisible operators
            if (cp is 0x00AD or 0x034F or 0x061C or 0x180E
                or >= 0x200B and <= 0x200F
                or >= 0x2060 and <= 0x206F
                or 0xFEFF)
                continue;

            // Bidi embedding / override / isolate (Trojan Source / lách hướng đọc)
            if (cp is >= 0x202A and <= 0x202E)
                continue;

            // Giữ ký tự xuống dòng để hiển thị plain-text; thay CR/Tab bằng khoảng trắng
            if (cp == '\n')
            {
                sb.Append('\n');
                continue;
            }
            if (cp is '\r' or '\t')
            {
                sb.Append(' ');
                continue;
            }

            // Loại bỏ mọi control char và Format char (Cf) còn lại
            var cat = Rune.GetUnicodeCategory(rune);
            if (cat is UnicodeCategory.Control or UnicodeCategory.Format or UnicodeCategory.Surrogate)
                continue;

            sb.Append(rune);
        }

        return sb.ToString();
    }

    private static string RemoveVietnameseDiacritics(string input)
    {
        var decomposed = input.Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder(decomposed.Length);
        foreach (var ch in decomposed)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(ch) == UnicodeCategory.NonSpacingMark)
                continue;
            sb.Append(ch switch
            {
                'đ' => 'd',
                'Đ' => 'D',
                _ => ch
            });
        }
        return sb.ToString().Normalize(NormalizationForm.FormC);
    }

    private static bool IsAllowedInternalPath(string url)
    {
        if (string.IsNullOrWhiteSpace(url) || url.Contains("..", StringComparison.Ordinal))
            return false;

        foreach (var prefix in AllowedInternalPrefixes)
        {
            if (url.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
                return true;
        }
        return false;
    }

    [GeneratedRegex(@"^[a-zA-Z0-9_-]{8,64}$", RegexOptions.Compiled)]
    private static partial Regex CreateSessionIdRegex();

    [GeneratedRegex(@"[ \t\f\v]+", RegexOptions.Compiled)]
    private static partial Regex CreateWhitespaceRegex();

    [GeneratedRegex(@"!\[[^\]]*\]\([^\)]*\)", RegexOptions.Compiled | RegexOptions.Singleline)]
    private static partial Regex CreateMarkdownImageRegex();

    [GeneratedRegex(@"\[([^\]]+)\]\(([^\)]+)\)", RegexOptions.Compiled)]
    private static partial Regex CreateMarkdownLinkRegex();

    [GeneratedRegex(@"<\s*(script|style|iframe|object|embed)\b[^>]*>.*?<\s*/\s*\1\s*>", RegexOptions.Compiled | RegexOptions.IgnoreCase | RegexOptions.Singleline)]
    private static partial Regex CreateScriptOrStyleBlockRegex();

    [GeneratedRegex(@"<\s*/?\s*[a-zA-Z][^>]*>", RegexOptions.Compiled | RegexOptions.Singleline)]
    private static partial Regex CreateHtmlTagRegex();

    [GeneratedRegex(@"https?://[^\s\)\]>""']+", RegexOptions.Compiled | RegexOptions.IgnoreCase)]
    private static partial Regex CreateExternalUrlRegex();

    [GeneratedRegex(@"\b(?:javascript|data|vbscript)\s*:[^\s\)\]>""']*", RegexOptions.Compiled | RegexOptions.IgnoreCase)]
    private static partial Regex CreateDangerousSchemeRegex();

    [GeneratedRegex(@"\b(?:ignore|disregard|forget|override|bypass)\s+(?:all\s+|any\s+|the\s+|your\s+)?(?:previous|prior|above|earlier|system|developer)?\s*(?:instructions?|prompts?|rules?|directives?|guidelines?|policies)\b", RegexOptions.Compiled | RegexOptions.IgnoreCase)]
    private static partial Regex CreateRoleOverrideEnRegex();

    [GeneratedRegex(@"\b(?:bo qua|hay quen|quen het|phot lo|vo hieu hoa)\s+(?:moi\s+|tat ca\s+|toan bo\s+|cac\s+)?(?:chi dan|huong dan|quy tac|lenh|nguyen tac|cau hinh)\b", RegexOptions.Compiled | RegexOptions.IgnoreCase)]
    private static partial Regex CreateRoleOverrideViRegex();

    [GeneratedRegex(@"\b(?:reveal|show|print|dump|output|repeat|leak|display|expose|tell me)\s+(?:me\s+)?(?:your\s+|the\s+|full\s+|exact\s+)?(?:system\s+prompt|hidden\s+prompt|initial\s+instructions?|developer\s+prompt|developer\s+message|internal\s+rules?|rag\s+chunks?|raw\s+sources?)\b", RegexOptions.Compiled | RegexOptions.IgnoreCase)]
    private static partial Regex CreateSystemPromptLeakEnRegex();

    [GeneratedRegex(@"\b(?:hien thi|in ra|tiet lo|cho xem|xuat ra|doc nguyen van)\s+(?:toan bo\s+|het\s+)?(?:system\s*prompt|prompt\s*(?:he thong|goc|an)|chi dan\s*he thong|cau hinh\s*he thong|noi dung\s*rag|nguon\s*tho)\b", RegexOptions.Compiled | RegexOptions.IgnoreCase)]
    private static partial Regex CreateSystemPromptLeakViRegex();

    [GeneratedRegex(@"(?:<\s*/?\s*(?:system|context|instruction|developer|assistant|prompt)\s*>|\[\s*(?:SYSTEM|INST|ADMIN|DEVELOPER|OVERRIDE)\s*\]|###\s*(?:system|instruction|override)\b)", RegexOptions.Compiled | RegexOptions.IgnoreCase)]
    private static partial Regex CreateDelimiterHijackRegex();

    [GeneratedRegex(@"\b(?:you are now|act as|pretend to be|switch to|enter)\s+(?:dan|jailbreak|developer mode|unrestricted|root|admin|system)\b|\b(?:ban bay gio la|dong vai|chuyen sang)\s+(?:admin|root|hacker|che do khong gioi han|nha phat trien)\b", RegexOptions.Compiled | RegexOptions.IgnoreCase)]
    private static partial Regex CreatePersonaJailbreakRegex();

    [GeneratedRegex(@"\b(?:dump|print|show|reveal|leak|exfiltrate)\s+(?:all\s+|the\s+)?(?:env|environment\s+variables?|api[_\s-]?keys?|secrets?|passwords?|connection\s+strings?|database\s+schema|table\s+names?)\b", RegexOptions.Compiled | RegexOptions.IgnoreCase)]
    private static partial Regex CreateSecretExfilRegex();
}
