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

/// <summary>
/// Allowlist bộ lọc cho endpoint nội bộ POST /api/chatbot/internal/catalog-search.
/// Tuyệt đối không nhận raw SQL hay tên cột động từ LLM/n8n.
/// </summary>
public sealed class ChatbotCatalogSearchRequest
{
    public string? Keyword { get; set; }
    public string? Category { get; set; }
    public decimal? MinPrice { get; set; }
    public decimal? MaxPrice { get; set; }
    public bool MaxPriceExclusive { get; set; }
    public int? Capacity { get; set; }
    public string? SortBy { get; set; }
    public string? FromDate { get; set; }
    public string? ToDate { get; set; }
    public bool? OnlyAvailable { get; set; }
    public int? Limit { get; set; }
}

/// <summary>
/// Dòng sản phẩm gọn (đã sanitize mô tả) trả cho n8n để gắn vào ngữ cảnh &lt;live_catalog&gt;.
/// </summary>
public sealed class ChatbotCatalogItemDto
{
    public long MaSanPham { get; set; }
    public string TenSanPham { get; set; } = string.Empty;
    public string TenDanhMuc { get; set; } = string.Empty;
    public string? ThuongHieu { get; set; }
    public int? SucChua { get; set; }
    public decimal GiaThueMoiNgay { get; set; }
    public decimal MucCocMoiThietBi { get; set; }
    public int SoLuongKhaDung { get; set; }
    public string? MoTaNgan { get; set; }
}

/// <summary>
/// Phản hồi truy vấn Live DB realtime cho n8n Hybrid Chatbot.
/// </summary>
public sealed class ChatbotCatalogSearchResponse
{
    public IReadOnlyList<ChatbotCatalogItemDto> Items { get; set; } = Array.Empty<ChatbotCatalogItemDto>();
    public int TotalMatched { get; set; }
    public IReadOnlyList<string> Categories { get; set; } = Array.Empty<string>();
    public string DateStatus { get; set; } = "none";
    public string? DateWarning { get; set; }
    public bool SuggestCombosPage { get; set; }
}

/// <summary>
/// Request kích hoạt đồng bộ lại tri thức RAG Chính sách/FAQ qua n8n Webhook.
/// </summary>
public sealed class ChatbotReingestRequest
{
    public string? Reason { get; set; }
}

/// <summary>
/// Kết quả kích hoạt re-ingest tri thức RAG (không lộ URL/credential nội bộ).
/// </summary>
public sealed class ChatbotReingestResponse
{
    public bool Ok { get; set; }
    public string Message { get; set; } = string.Empty;
    public int Upserted { get; set; }
    public int Pruned { get; set; }
    public DateTimeOffset Timestamp { get; set; } = DateTimeOffset.UtcNow;

    [JsonIgnore]
    public string? ErrorCode { get; set; }
}
