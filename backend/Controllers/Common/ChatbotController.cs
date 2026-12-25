using GearGo.Configuration;
using GearGo.Helpers;
using GearGo.Helpers.Authorization;
using GearGo.Models.DTOs.Chatbot;
using GearGo.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

namespace GearGo.Controllers.Common;

/// <summary>
/// Endpoint cho Chatbot AI Hybrid:
/// - Công khai: POST /api/chatbot/messages (Rate-limit + PromptInjectionGuard + Allowlist SP).
/// - Nội bộ n8n: POST /api/chatbot/internal/catalog-search (khóa fail-closed X-N8N-API-KEY).
/// - Quản trị: POST /api/chatbot/reingest (yêu cầu quyền ChinhSach_Quan).
/// </summary>
[ApiController]
[Route("api/chatbot")]
public class ChatbotController : BaseApiController
{
    private readonly IChatbotProxyService _chatbotProxy;
    private readonly IChatbotCatalogService _catalogService;
    private readonly ChatbotOptions _options;

    public ChatbotController(
        IChatbotProxyService chatbotProxy,
        IChatbotCatalogService catalogService,
        IOptions<ChatbotOptions> options)
    {
        _chatbotProxy = chatbotProxy;
        _catalogService = catalogService;
        _options = options.Value;
    }

    [HttpPost("messages")]
    [AllowAnonymous]
    public async Task<IActionResult> GuiTinNhan([FromBody] ChatMessageRequest? req, CancellationToken ct)
    {
        if (req == null)
        {
            return BadRequest(new
            {
                maLoi = "CHAT_INPUT_KHONG_HOP_LE",
                thongDiep = "Dữ liệu tin nhắn không hợp lệ."
            });
        }

        // [SEC-08] Ưu tiên MaTaiKhoan từ JWT; nếu ẩn danh dùng trực tiếp RemoteIpAddress
        // (TUYỆT ĐỐI không tin header X-Forwarded-For tự gửi từ client).
        var maTaiKhoan = MaTaiKhoanHienTaiOrSystem(0);
        var actorKey = maTaiKhoan > 0
            ? $"user:{maTaiKhoan}"
            : $"ip:{HttpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown"}";

        var response = await _chatbotProxy.GuiTinNhanAsync(req, actorKey, ct);
        return Ok(response);
    }

    /// <summary>
    /// Endpoint nội bộ read-only để n8n truy vấn danh mục, giá và tồn kho realtime từ PostgreSQL.
    /// Áp dụng fail-closed: từ chối 401 nếu Chatbot:ApiKey chưa cấu hình hoặc header X-N8N-API-KEY không khớp.
    /// </summary>
    [HttpPost("internal/catalog-search")]
    [AllowAnonymous]
    public async Task<IActionResult> TimKiemCatalogNoiBo(
        [FromBody] ChatbotCatalogSearchRequest? req,
        CancellationToken ct)
    {
        var providedKey = Request.Headers["X-N8N-API-KEY"].FirstOrDefault();
        if (!ChatbotCatalogFilterCore.IsApiKeyAuthorized(_options.ApiKey, providedKey))
        {
            return Unauthorized(new
            {
                maLoi = "CHAT_INTERNAL_UNAUTHORIZED",
                thongDiep = "Khóa xác thực nội bộ không hợp lệ."
            });
        }

        var response = await _catalogService.TimKiemRealtimeAsync(req ?? new ChatbotCatalogSearchRequest(), ct);
        return Ok(response);
    }

    /// <summary>
    /// Endpoint Quản trị kích hoạt đồng bộ lại tri thức RAG Chính sách/FAQ qua n8n Webhook.
    /// </summary>
    [HttpPost("reingest")]
    [Authorize]
    [RequirePermission(DomainConstants.Permissions.ChinhSach_Quan)]
    public async Task<IActionResult> KichHoatReingest(
        [FromBody] ChatbotReingestRequest? req,
        CancellationToken ct)
    {
        var result = await _chatbotProxy.KichHoatReingestAsync(req?.Reason ?? "admin_manual", ct);
        if (!result.Ok)
        {
            var statusCode = result.ErrorCode == "CHAT_REINGEST_NOT_CONFIGURED" ? 503 : 502;
            return StatusCode(statusCode, new
            {
                maLoi = result.ErrorCode ?? "CHAT_REINGEST_FAILED",
                thongDiep = result.Message
            });
        }

        return Ok(result);
    }
}
