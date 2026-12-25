using GearGo.Models.DTOs.Chatbot;

namespace GearGo.Services.Interfaces;

public interface IChatbotProxyService
{
    Task<ChatMessageResponse> GuiTinNhanAsync(
        ChatMessageRequest req,
        string actorKey,
        CancellationToken ct = default);

    Task<ChatbotReingestResponse> KichHoatReingestAsync(
        string reason,
        CancellationToken ct = default);
}
