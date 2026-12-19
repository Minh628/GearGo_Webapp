using GearGo.Helpers;
using GearGo.Models.DTOs.Chatbot;
using GearGo.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GearGo.Controllers.Common;

/// <summary>
/// Endpoint công khai cho Floating AI Chatbot Widget (TASK-05).
/// Toàn bộ validation, rate-limit (20/min + 1 in-flight/sessionId), prompt guardrail và allowlist sản phẩm
/// chạy qua IChatbotProxyService.
/// </summary>
[ApiController]
[Route("api/chatbot")]
public class ChatbotController : BaseApiController
{
    private readonly IChatbotProxyService _chatbotProxy;

    public ChatbotController(IChatbotProxyService chatbotProxy)
    {
        _chatbotProxy = chatbotProxy;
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
}
