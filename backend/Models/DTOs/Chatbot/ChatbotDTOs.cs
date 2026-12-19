using System.Text.Json.Serialization;

namespace GearGo.Models.DTOs.Chatbot;

/// <summary>
/// Request gửi tin nhắn từ Floating Chat Widget tới Backend Proxy.
/// Chỉ khai báo đúng 2 trường allowlist (SessionId, Message) để chặn Mass Assignment
/// (systemPrompt, role, model, sources, productIds từ client đều bị bỏ qua).
/// </summary>
public sealed class ChatMessageRequest
{
    public string? SessionId { get; set; }
    public string? Message { get; set; }
}

/// <summary>
/// Response trả ra công khai cho FE — tuyệt đối KHÔNG chứa trường sources hay raw RAG chunks (SEC-05).
/// </summary>
public sealed class ChatMessageResponse
{
    public string Reply { get; set; } = string.Empty;
    public IReadOnlyList<string> QuickReplies { get; set; } = Array.Empty<string>();
    public IReadOnlyList<ChatProductCardDto> Products { get; set; } = Array.Empty<ChatProductCardDto>();
    public bool Fallback { get; set; }
}

/// <summary>
/// Thẻ sản phẩm gợi ý đã được đối chiếu allowlist trực tiếp từ PostgreSQL (chỉ SP DangKinhDoanh).
/// </summary>
public sealed class ChatProductCardDto
{
    public long MaSanPham { get; set; }
    public string TenSanPham { get; set; } = string.Empty;
    public decimal GiaThueNgay { get; set; }
    public decimal TienCoc { get; set; }
    public string HinhAnh { get; set; } = string.Empty;
    public string DuongDan { get; set; } = string.Empty;
}

/// <summary>
/// DTO nội bộ giải mã phản hồi từ webhook n8n; không expose ra ngoài Controller.
/// </summary>
internal sealed class N8nChatResponseDto
{
    [JsonPropertyName("reply")]
    public string? Reply { get; set; }

    [JsonPropertyName("quickReplies")]
    public List<string>? QuickReplies { get; set; }

    [JsonPropertyName("productIds")]
    public List<long>? ProductIds { get; set; }
}
