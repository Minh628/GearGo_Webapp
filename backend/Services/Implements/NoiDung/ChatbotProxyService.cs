using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using GearGo.Configuration;
using GearGo.Data;
using GearGo.Exceptions;
using GearGo.Helpers;
using GearGo.Models.DTOs.Chatbot;
using GearGo.Models.Enums;
using GearGo.Services.Interfaces;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace GearGo.Services.Implements.NoiDung;

/// <summary>
/// Backend Proxy Chatbot AI (TASK-05):
/// Validate biên → Rate limit + 1 in-flight/sessionId (SEC-08) → PromptInjectionGuard (SEC-01)
/// → Gọi n8n HTTP (timeout 20s, 0 DB tx mở) → SanitizeOutput + bỏ sources (SEC-02/05)
/// → Đối chiếu allowlist SanPhams (DangKinhDoanh) từ PostgreSQL → Fallback an toàn khi n8n lỗi.
/// </summary>
public sealed class ChatbotProxyService : IChatbotProxyService
{
    private const int MaxQuickReplies = 4;
    private const int MaxQuickReplyLength = 60;

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    private static readonly IReadOnlyList<string> DefaultQuickReplies =
    [
        "Xem Combo dã ngoại",
        "Chính sách đặt cọc & hủy đơn",
        "Tư vấn lều 4 người",
        "Hướng dẫn thuê thiết bị"
    ];

    private const string InjectionRefusalReply =
        "Mình là trợ lý tư vấn thiết bị dã ngoại của GearGo nên chỉ hỗ trợ câu hỏi về sản phẩm, combo cắm trại, giá thuê và chính sách đặt cọc/hủy đơn. Bạn cần tư vấn thiết bị cho chuyến đi nào?";

    private const string FallbackReply =
        "Trợ lý AI hiện đang bận kết nối. Bạn có thể xem nhanh các gói Combo gợi ý sẵn tại /combos hoặc chọn danh mục thiết bị trên trang chủ để đặt thuê ngay.";

    private readonly HttpClient _httpClient;
    private readonly ApplicationDbContext _db;
    private readonly ChatbotOptions _options;
    private readonly IChatbotRateLimiter _rateLimiter;
    private readonly ILogger<ChatbotProxyService> _logger;

    public ChatbotProxyService(
        HttpClient httpClient,
        ApplicationDbContext db,
        IOptions<ChatbotOptions> options,
        IChatbotRateLimiter rateLimiter,
        ILogger<ChatbotProxyService> logger)
    {
        _httpClient = httpClient;
        _db = db;
        _options = options.Value;
        _rateLimiter = rateLimiter;
        _logger = logger;
    }

    public async Task<ChatMessageResponse> GuiTinNhanAsync(
        ChatMessageRequest req,
        string actorKey,
        CancellationToken ct = default)
    {
        if (req == null)
            throw new DuLieuKhongHopLeException("CHAT_INPUT_KHONG_HOP_LE", "Dữ liệu tin nhắn không hợp lệ.");

        var sessionId = req.SessionId?.Trim() ?? string.Empty;
        if (!PromptInjectionGuard.IsValidSessionId(sessionId))
            throw new DuLieuKhongHopLeException("CHAT_INPUT_KHONG_HOP_LE", "Mã phiên chat không hợp lệ (8-64 ký tự chữ, số, '_', '-').");

        // [SEC-01] Chuẩn hóa NFKC + loại bỏ Unicode smuggling trước khi kiểm tra độ dài và injection
        var sanitizedMessage = PromptInjectionGuard.SanitizeInput(req.Message);
        var maxLen = Math.Max(1, _options.MaxMessageLength);
        if (sanitizedMessage.Length == 0 || sanitizedMessage.Length > maxLen)
            throw new DuLieuKhongHopLeException(
                "CHAT_INPUT_KHONG_HOP_LE",
                $"Nội dung tin nhắn phải từ 1 đến {maxLen} ký tự.");

        // [SEC-08] Kiểm tra rate-limit 20 req/phút theo actorKey và khóa tối đa 1 request in-flight mỗi sessionId
        var safeActor = string.IsNullOrWhiteSpace(actorKey) ? "ip:unknown" : actorKey;
        if (!_rateLimiter.TryConsumeRateLimit(safeActor, _options.MaxRequestsPerMinute, out var retryAfter))
            throw new ChatbotRateLimitException(
                "Bạn đang gửi tin nhắn quá nhanh. Vui lòng thử lại sau ít phút.",
                retryAfter);

        if (!_rateLimiter.TryAcquireInFlight(sessionId))
            throw new ChatbotRateLimitException(
                "Phiên chat đang xử lý tin nhắn trước đó. Vui lòng chờ phản hồi xong rồi gửi tiếp.",
                retryAfterSeconds: 3);

        try
        {
            // [SEC-01/05] Chặn ngay prompt injection ở lớp biên, không chuyển tiếp sang n8n/Gemini để bảo vệ quota
            if (PromptInjectionGuard.IsSuspiciousInjection(sanitizedMessage))
            {
                _logger.LogWarning("Chặn nghi ngờ prompt injection từ actor {Actor} (session {Session})", safeActor, sessionId);
                return new ChatMessageResponse
                {
                    Reply = InjectionRefusalReply,
                    QuickReplies = DefaultQuickReplies,
                    Products = Array.Empty<ChatProductCardDto>(),
                    Fallback = false
                };
            }

            // Nếu chưa cấu hình webhook n8n, trả fallback an toàn kèm gợi ý combo
            if (string.IsNullOrWhiteSpace(_options.ChatWebhookUrl))
            {
                return await BuildFallbackResponseAsync(ct);
            }

            // Gửi kèm danh mục hiển thị để bước Intent của n8n nhận diện đúng tên danh mục thật
            var visibleCategories = await _db.DanhMucSanPhams.AsNoTracking()
                .Where(d => d.TrangThai == "HienThi")
                .OrderBy(d => d.ThuTuHienThi)
                .Select(d => d.TenDanhMuc)
                .ToListAsync(ct);

            // [SEC-08] Gọi HTTP ra n8n hoàn toàn ngoài DB transaction với timeout tường minh (mặc định 30s)
            var n8nResult = await CallN8nWebhookAsync(sessionId, sanitizedMessage, visibleCategories, ct);
            if (n8nResult == null)
            {
                return await BuildFallbackResponseAsync(ct);
            }

            // [SEC-02 & SEC-05] Làm sạch reply (xóa markdown image/HTML/URL ngoài) và bỏ hoàn toàn trường sources
            var cleanReply = PromptInjectionGuard.SanitizeOutput(n8nResult.Reply);
            if (string.IsNullOrWhiteSpace(cleanReply))
            {
                return await BuildFallbackResponseAsync(ct);
            }

            var cleanQuickReplies = SanitizeQuickReplies(n8nResult.QuickReplies);
            var productCards = await ResolveAllowedProductsAsync(n8nResult.ProductIds, ct);

            return new ChatMessageResponse
            {
                Reply = cleanReply,
                QuickReplies = cleanQuickReplies,
                Products = productCards,
                Fallback = false
            };
        }
        finally
        {
            // Luôn giải phóng khóa in-flight kể cả khi timeout hoặc ngoại lệ (tránh treo phiên vĩnh viễn)
            _rateLimiter.ReleaseInFlight(sessionId);
        }
    }

    public async Task<ChatbotReingestResponse> KichHoatReingestAsync(string reason, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(_options.ReingestWebhookUrl))
            return new ChatbotReingestResponse { Ok = false, ErrorCode = "CHAT_REINGEST_NOT_CONFIGURED", Message = "Chưa cấu hình webhook đồng bộ tri thức AI (CHATBOT_REINGEST_WEBHOOK_URL)." };

        // Gọi HTTP ra n8n ngoài DB transaction với timeout ngắn (mặc định 5s)
        var timeoutSeconds = Math.Clamp(_options.ReingestTimeoutSeconds, 1, 30);
        using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeoutCts.CancelAfter(TimeSpan.FromSeconds(timeoutSeconds));
        var safeReason = string.IsNullOrWhiteSpace(reason) ? "manual" : reason.Trim();

        try
        {
            using var httpRequest = new HttpRequestMessage(HttpMethod.Post, _options.ReingestWebhookUrl);
            if (!string.IsNullOrWhiteSpace(_options.ApiKey))
                httpRequest.Headers.Add("X-N8N-API-KEY", _options.ApiKey);
            httpRequest.Content = new StringContent(JsonSerializer.Serialize(new { reason = safeReason }), Encoding.UTF8, "application/json");

            using var resp = await _httpClient.SendAsync(httpRequest, timeoutCts.Token);
            if (!resp.IsSuccessStatusCode)
            {
                _logger.LogWarning("n8n re-ingest webhook trả HTTP {StatusCode} (reason={Reason})", (int)resp.StatusCode, safeReason);
                return new ChatbotReingestResponse { Ok = false, ErrorCode = "CHAT_REINGEST_FAILED", Message = $"Đồng bộ tri thức AI thất bại (HTTP {(int)resp.StatusCode})." };
            }

            var parsed = await resp.Content.ReadFromJsonAsync<ChatbotReingestResponse>(JsonOptions, timeoutCts.Token);
            return parsed is { Ok: true }
                ? parsed
                : new ChatbotReingestResponse { Ok = true, Message = "Đã kích hoạt đồng bộ tri thức AI thành công.", Timestamp = DateTimeOffset.UtcNow };
        }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested)
        {
            _logger.LogWarning("n8n re-ingest webhook quá thời gian chờ ({Timeout}s)", timeoutSeconds);
            return new ChatbotReingestResponse { Ok = false, ErrorCode = "CHAT_REINGEST_TIMEOUT", Message = "Yêu cầu đồng bộ tri thức AI quá thời gian chờ." };
        }
        catch (Exception ex) when (ex is HttpRequestException or JsonException or InvalidOperationException)
        {
            _logger.LogWarning(ex, "Lỗi kết nối webhook đồng bộ tri thức AI");
            return new ChatbotReingestResponse { Ok = false, ErrorCode = "CHAT_REINGEST_FAILED", Message = "Không thể kết nối dịch vụ đồng bộ tri thức AI." };
        }
    }

    private async Task<N8nChatResponseDto?> CallN8nWebhookAsync(
        string sessionId, string cleanMessage, IReadOnlyList<string> categories, CancellationToken ct)
    {
        var timeoutSeconds = Math.Clamp(_options.TimeoutSeconds, 1, 60);
        using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeoutCts.CancelAfter(TimeSpan.FromSeconds(timeoutSeconds));
        try
        {
            using var httpRequest = new HttpRequestMessage(HttpMethod.Post, _options.ChatWebhookUrl);
            if (!string.IsNullOrWhiteSpace(_options.ApiKey))
                httpRequest.Headers.Add("X-N8N-API-KEY", _options.ApiKey);
            httpRequest.Content = new StringContent(
                JsonSerializer.Serialize(new { sessionId, message = cleanMessage, categories }),
                Encoding.UTF8, "application/json");

            using var resp = await _httpClient.SendAsync(httpRequest, timeoutCts.Token);
            if (!resp.IsSuccessStatusCode)
            {
                _logger.LogWarning("n8n chatbot webhook trả HTTP {StatusCode} cho session {Session}", (int)resp.StatusCode, sessionId);
                return null;
            }
            return await resp.Content.ReadFromJsonAsync<N8nChatResponseDto>(JsonOptions, timeoutCts.Token);
        }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested)
        {
            _logger.LogWarning("n8n chatbot webhook quá thời gian chờ ({Timeout}s) cho session {Session}", timeoutSeconds, sessionId);
            return null;
        }
        catch (Exception ex) when (ex is HttpRequestException or JsonException or InvalidOperationException)
        {
            // [SEC-05] Không trả chi tiết lỗi/URL nội bộ ra response; chỉ log nội bộ và chuyển sang fallback
            _logger.LogWarning(ex, "Lỗi kết nối hoặc giải mã phản hồi n8n chatbot cho session {Session}", sessionId);
            return null;
        }
    }

    private async Task<IReadOnlyList<ChatProductCardDto>> ResolveAllowedProductsAsync(List<long>? requestedIds, CancellationToken ct)
    {
        if (requestedIds == null || requestedIds.Count == 0) return Array.Empty<ChatProductCardDto>();
        var distinctIds = requestedIds.Where(id => id > 0).Distinct().Take(Math.Clamp(_options.MaxProductCards, 1, 8)).ToList();
        if (distinctIds.Count == 0) return Array.Empty<ChatProductCardDto>();

        // Chỉ trả sản phẩm đang kinh doanh thực tế từ PostgreSQL (chặn LLM bịa ID hoặc lộ SP tạm ngưng)
        var rows = await _db.SanPhams.AsNoTracking()
            .Where(s => distinctIds.Contains(s.MaSanPham) && s.TrangThaiKinhDoanh == TrangThaiKinhDoanh.DangKinhDoanh)
            .Select(s => new
            {
                s.MaSanPham, s.TenSanPham, s.GiaThueMoiNgay, s.MucCocMoiThietBi,
                HinhAnh = s.HinhAnhs.OrderByDescending(h => h.LaAnhChinh).ThenBy(h => h.ThuTu).Select(h => h.DuongDan).FirstOrDefault()
            })
            .ToListAsync(ct);

        var map = rows.ToDictionary(r => r.MaSanPham);
        return distinctIds.Where(map.ContainsKey).Select(id =>
        {
            var sp = map[id];
            return new ChatProductCardDto
            {
                MaSanPham = sp.MaSanPham, TenSanPham = sp.TenSanPham,
                GiaThueNgay = sp.GiaThueMoiNgay, TienCoc = sp.MucCocMoiThietBi,
                HinhAnh = sp.HinhAnh ?? "/images/categories/combo.jpg",
                DuongDan = $"/products/{sp.MaSanPham}"
            };
        }).ToList();
    }

    private static IReadOnlyList<string> SanitizeQuickReplies(List<string>? rawReplies)
    {
        if (rawReplies == null || rawReplies.Count == 0) return DefaultQuickReplies;
        var list = new List<string>(MaxQuickReplies);
        foreach (var item in rawReplies)
        {
            var cleaned = PromptInjectionGuard.SanitizeOutput(item);
            if (string.IsNullOrWhiteSpace(cleaned)) continue;
            if (cleaned.Length > MaxQuickReplyLength) cleaned = cleaned[..MaxQuickReplyLength].TrimEnd();
            if (!list.Contains(cleaned, StringComparer.OrdinalIgnoreCase)) list.Add(cleaned);
            if (list.Count >= MaxQuickReplies) break;
        }
        return list.Count > 0 ? list : DefaultQuickReplies;
    }

    private Task<ChatMessageResponse> BuildFallbackResponseAsync(CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested();
        return Task.FromResult(new ChatMessageResponse
        {
            Reply = FallbackReply, QuickReplies = DefaultQuickReplies,
            Products = Array.Empty<ChatProductCardDto>(), Fallback = true
        });
    }
}
