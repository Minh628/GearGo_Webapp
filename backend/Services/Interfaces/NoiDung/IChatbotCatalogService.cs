using GearGo.Models.DTOs.Chatbot;

namespace GearGo.Services.Interfaces;

/// <summary>
/// Dịch vụ truy vấn danh mục, giá thuê và tồn kho realtime từ PostgreSQL phục vụ Chatbot Hybrid.
/// </summary>
public interface IChatbotCatalogService
{
    Task<ChatbotCatalogSearchResponse> TimKiemRealtimeAsync(
        ChatbotCatalogSearchRequest req,
        CancellationToken ct = default);
}
