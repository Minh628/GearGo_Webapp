using System.Net;
using System.Net.Sockets;

namespace GearGo.Helpers;

/// <summary>
/// Pure helper chuẩn hóa và kiểm tra URL hình ảnh (danh mục/sản phẩm) theo cơ chế allowlist:
/// chỉ chấp nhận đường dẫn nội bộ /images/..., /uploads/... hoặc https:// trỏ tới host công khai.
/// Chặn XSS (javascript:, data:), path traversal (..) và SSRF (IP nội bộ/loopback/metadata).
/// </summary>
public static class ImageUrlValidator
{
    public const int MaxLength = 500;

    private static readonly string[] AllowedRelativePrefixes = ["/images/", "/uploads/"];

    public static bool TryNormalizeAndValidate(string? raw, out string? normalized, out string error)
    {
        normalized = null;
        error = string.Empty;

        // Cho phép để trống để xóa/không gán ảnh (cột hinh_anh nullable).
        if (string.IsNullOrWhiteSpace(raw))
            return true;

        var trimmed = raw.Trim();
        if (trimmed.Length > MaxLength)
        {
            error = $"Đường dẫn hình ảnh không được vượt quá {MaxLength} ký tự.";
            return false;
        }

        // Chặn ký tự điều khiển hoặc khoảng trắng ẩn bên trong URL để tránh header/HTML injection.
        foreach (var ch in trimmed)
        {
            if (char.IsControl(ch) || char.IsWhiteSpace(ch))
            {
                error = "Đường dẫn hình ảnh chứa ký tự không hợp lệ.";
                return false;
            }
        }

        if (trimmed.StartsWith('/'))
            return ValidateRelativePath(trimmed, out normalized, out error);

        return ValidatePublicHttpsUrl(trimmed, out normalized, out error);
    }

    private static bool ValidateRelativePath(string path, out string? normalized, out string error)
    {
        normalized = null;
        error = string.Empty;

        // Chặn protocol-relative URL (//evil.com/x.png) và backslash (\).
        if (path.StartsWith("//", StringComparison.Ordinal) || path.Contains('\\'))
        {
            error = "Đường dẫn ảnh nội bộ không hợp lệ.";
            return false;
        }

        var hasAllowedPrefix = AllowedRelativePrefixes.Any(prefix =>
            path.StartsWith(prefix, StringComparison.OrdinalIgnoreCase));
        if (!hasAllowedPrefix)
        {
            error = "Đường dẫn ảnh nội bộ chỉ chấp nhận tiền tố /images/ hoặc /uploads/.";
            return false;
        }

        // Chặn traversal kể cả khi đã URL-encode (%2e%2e, %5c) hoặc nằm sau query/fragment.
        string decoded;
        try
        {
            decoded = Uri.UnescapeDataString(path);
        }
        catch (UriFormatException)
        {
            error = "Đường dẫn ảnh nội bộ chứa chuỗi mã hóa không hợp lệ.";
            return false;
        }

        if (ContainsTraversalOrQuery(path) || ContainsTraversalOrQuery(decoded))
        {
            error = "Đường dẫn ảnh nội bộ không được chứa '..' hoặc ký tự thoát thư mục.";
            return false;
        }

        // Bảo đảm sau prefix vẫn còn tên tệp thực sự (tránh "/images/" rỗng).
        var matchedPrefix = AllowedRelativePrefixes.First(p => path.StartsWith(p, StringComparison.OrdinalIgnoreCase));
        if (path.Length <= matchedPrefix.Length)
        {
            error = "Đường dẫn ảnh nội bộ thiếu tên tệp.";
            return false;
        }

        normalized = path;
        return true;
    }

    private static bool ContainsTraversalOrQuery(string value)
        => value.Contains("..", StringComparison.Ordinal)
           || value.Contains('\\')
           || value.Contains('?')
           || value.Contains('#');

    private static bool ValidatePublicHttpsUrl(string raw, out string? normalized, out string error)
    {
        normalized = null;
        error = string.Empty;

        if (!Uri.TryCreate(raw, UriKind.Absolute, out var uri))
        {
            error = "URL hình ảnh không đúng định dạng.";
            return false;
        }

        // Chỉ cho phép HTTPS để tránh mixed-content và chặn triệt để javascript:/data:/file:/http:.
        if (!string.Equals(uri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase))
        {
            error = "URL hình ảnh ngoài chỉ chấp nhận giao thức https://.";
            return false;
        }

        // Chặn userinfo dạng https://user:pass@host dễ bị lợi dụng lừa parser URL.
        if (!string.IsNullOrEmpty(uri.UserInfo))
        {
            error = "URL hình ảnh không được chứa thông tin xác thực trong đường dẫn.";
            return false;
        }

        var host = uri.IdnHost.TrimEnd('.');
        if (string.IsNullOrEmpty(host) || IsBlockedHost(host))
        {
            error = "URL hình ảnh không được trỏ tới địa chỉ nội bộ hoặc loopback.";
            return false;
        }

        normalized = raw;
        return true;
    }

    private static bool IsBlockedHost(string host)
    {
        var lower = host.ToLowerInvariant();
        if (lower == "localhost"
            || lower.EndsWith(".localhost", StringComparison.Ordinal)
            || lower.EndsWith(".local", StringComparison.Ordinal)
            || lower.EndsWith(".internal", StringComparison.Ordinal))
        {
            return true;
        }

        // Bóc ngoặc vuông của IPv6 literal nếu Uri trả về dạng [::1].
        var ipCandidate = host.StartsWith('[') && host.EndsWith(']') ? host[1..^1] : host;
        if (IPAddress.TryParse(ipCandidate, out var ip))
            return IsPrivateOrSpecialIp(ip);

        // Hostname công khai phải có ít nhất một dấu chấm (chặn tên dịch vụ Docker nội bộ như https://pgvector/...).
        return !host.Contains('.');
    }

    private static bool IsPrivateOrSpecialIp(IPAddress ip)
    {
        if (ip.IsIPv4MappedToIPv6)
            ip = ip.MapToIPv4();

        if (IPAddress.IsLoopback(ip))
            return true;

        if (ip.AddressFamily == AddressFamily.InterNetwork)
        {
            var b = ip.GetAddressBytes();
            return b[0] == 0                                          // 0.0.0.0/8
                   || b[0] == 10                                      // 10.0.0.0/8 (RFC1918)
                   || (b[0] == 100 && b[1] >= 64 && b[1] <= 127)      // 100.64.0.0/10 (CGNAT)
                   || b[0] == 127                                     // 127.0.0.0/8 (Loopback)
                   || (b[0] == 169 && b[1] == 254)                    // 169.254.0.0/16 (Link-local / Cloud Metadata)
                   || (b[0] == 172 && b[1] >= 16 && b[1] <= 31)       // 172.16.0.0/12 (RFC1918)
                   || (b[0] == 192 && b[1] == 168)                    // 192.168.0.0/16 (RFC1918)
                   || b[0] >= 224;                                    // Multicast & Reserved
        }

        if (ip.AddressFamily == AddressFamily.InterNetworkV6)
        {
            var b = ip.GetAddressBytes();
            return ip.Equals(IPAddress.IPv6Any)
                   || ip.IsIPv6LinkLocal
                   || ip.IsIPv6SiteLocal
                   || ip.IsIPv6Multicast
                   || (b[0] & 0xFE) == 0xFC;                          // fc00::/7 (Unique Local)
        }

        return true;
    }
}
