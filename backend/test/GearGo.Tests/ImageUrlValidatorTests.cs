using GearGo.Helpers;
using Xunit;

namespace GearGo.Tests;

/// <summary>
/// Unit test Pure Core cho ImageUrlValidator (TASK-01): allowlist đường dẫn nội bộ + HTTPS công khai,
/// chặn XSS (javascript:, data:), path traversal và SSRF vào IP nội bộ/loopback/metadata.
/// </summary>
public class ImageUrlValidatorTests
{
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void ChoPhepRong_DeXoaHoacKhongGanAnh(string? input)
    {
        var ok = ImageUrlValidator.TryNormalizeAndValidate(input, out var normalized, out var error);

        Assert.True(ok);
        Assert.Null(normalized);
        Assert.Equal(string.Empty, error);
    }

    [Theory]
    [InlineData("/images/categories/tent.jpg", "/images/categories/tent.jpg")]
    [InlineData("  /uploads/categories/abc123.png  ", "/uploads/categories/abc123.png")]
    [InlineData("/images/products/ecoflow-river-2.jpg", "/images/products/ecoflow-river-2.jpg")]
    [InlineData("https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?w=600", "https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?w=600")]
    [InlineData("https://cdn.example.com/geargo/cat-1.webp", "https://cdn.example.com/geargo/cat-1.webp")]
    public void ChapNhanUrlHopLe(string input, string expected)
    {
        var ok = ImageUrlValidator.TryNormalizeAndValidate(input, out var normalized, out var error);

        Assert.True(ok, $"Kỳ vọng hợp lệ nhưng lỗi: {error}");
        Assert.Equal(expected, normalized);
        Assert.Equal(string.Empty, error);
    }

    [Theory]
    [InlineData("javascript:alert(1)")]
    [InlineData("JAVASCRIPT:alert(document.cookie)")]
    [InlineData("data:image/svg+xml;base64,PHN2Zy8+")]
    [InlineData("file:///etc/passwd")]
    [InlineData("http://images.unsplash.com/photo.jpg")]
    [InlineData("//evil.example.com/leak.png")]
    [InlineData("/images/../appsettings.json")]
    [InlineData("/uploads/%2e%2e/secrets.json")]
    [InlineData("/uploads/categories\\evil.png")]
    [InlineData("/images/")]
    [InlineData("/api/auth/dang-nhap")]
    [InlineData("frontend/public/images/categories/combo.jpg")]
    [InlineData("https://localhost/admin.png")]
    [InlineData("https://sub.localhost/a.png")]
    [InlineData("https://127.0.0.1/secret.png")]
    [InlineData("https://169.254.169.254/latest/meta-data/")]
    [InlineData("https://10.0.0.5/internal.png")]
    [InlineData("https://172.16.0.10/internal.png")]
    [InlineData("https://192.168.1.1/router.png")]
    [InlineData("https://[::1]/loopback.png")]
    [InlineData("https://[fc00::1]/ula.png")]
    [InlineData("https://[fe80::1]/linklocal.png")]
    [InlineData("https://[::ffff:127.0.0.1]/mapped.png")]
    [InlineData("https://2130706433/int-loopback.png")]
    [InlineData("https://pgvector/internal-docker.png")]
    [InlineData("https://user:pass@images.unsplash.com/a.jpg")]
    [InlineData("https://images.unsplash.com/a.jpg\nX-Injected: 1")]
    public void ChanUrlDocHaiHoacKhongHopLe(string input)
    {
        var ok = ImageUrlValidator.TryNormalizeAndValidate(input, out var normalized, out var error);

        Assert.False(ok, $"Kỳ vọng bị chặn nhưng lại chấp nhận: {input}");
        Assert.Null(normalized);
        Assert.NotEmpty(error);
    }

    [Fact]
    public void ChanUrlVuotQuaDoDaiToiDa500()
    {
        var tooLong = "https://images.unsplash.com/" + new string('a', 500) + ".jpg";

        var ok = ImageUrlValidator.TryNormalizeAndValidate(tooLong, out var normalized, out var error);

        Assert.False(ok);
        Assert.Null(normalized);
        Assert.Contains("500", error);
    }
}
