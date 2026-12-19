namespace GearGo.Configuration;

/// <summary>
/// Cấu hình cho Backend Proxy Chatbot AI (map từ section "Chatbot" trong appsettings.json
/// và cho phép ghi đè qua biến môi trường CHATBOT_WEBHOOK_URL / CHATBOT_N8N_API_KEY).
/// </summary>
public sealed class ChatbotOptions
{
    public const string Section = "Chatbot";

    public string? ChatWebhookUrl { get; set; }
    public string? ApiKey { get; set; }
    public int TimeoutSeconds { get; set; } = 20;
    public int MaxMessageLength { get; set; } = 1000;
    public int MaxRequestsPerMinute { get; set; } = 20;
    public int MaxProductCards { get; set; } = 4;
}
