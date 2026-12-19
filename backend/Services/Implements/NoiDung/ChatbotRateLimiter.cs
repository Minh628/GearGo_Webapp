using System.Collections.Concurrent;

namespace GearGo.Services.Implements.NoiDung;

/// <summary>
/// Singleton kiểm soát lưu lượng Chatbot (SEC-08):
/// - Sliding window tối đa N request/60s theo actorKey (userId hoặc RemoteIP).
/// - Tối đa 1 request đang xử lý (in-flight) trên mỗi sessionId để chống concurrent flooding đốt quota Gemini.
/// </summary>
public interface IChatbotRateLimiter
{
    bool TryConsumeRateLimit(string actorKey, int maxRequestsPerMinute, out int retryAfterSeconds);
    bool TryAcquireInFlight(string sessionId);
    void ReleaseInFlight(string sessionId);
}

public sealed class ChatbotRateLimiter : IChatbotRateLimiter
{
    private static readonly TimeSpan Window = TimeSpan.FromMinutes(1);

    private readonly TimeProvider _timeProvider;
    private readonly ConcurrentDictionary<string, ActorWindow> _windows = new(StringComparer.Ordinal);
    private readonly ConcurrentDictionary<string, byte> _inFlightSessions = new(StringComparer.Ordinal);

    public ChatbotRateLimiter(TimeProvider? timeProvider = null)
    {
        _timeProvider = timeProvider ?? TimeProvider.System;
    }

    public bool TryConsumeRateLimit(string actorKey, int maxRequestsPerMinute, out int retryAfterSeconds)
    {
        retryAfterSeconds = 0;
        var limit = Math.Max(1, maxRequestsPerMinute);
        var now = _timeProvider.GetUtcNow();
        var window = _windows.GetOrAdd(actorKey, _ => new ActorWindow());

        lock (window.SyncRoot)
        {
            while (window.Timestamps.Count > 0 && now - window.Timestamps.Peek() >= Window)
                window.Timestamps.Dequeue();

            if (window.Timestamps.Count >= limit)
            {
                var oldest = window.Timestamps.Peek();
                var wait = (oldest + Window) - now;
                retryAfterSeconds = Math.Max(1, (int)Math.Ceiling(wait.TotalSeconds));
                return false;
            }

            window.Timestamps.Enqueue(now);
            return true;
        }
    }

    public bool TryAcquireInFlight(string sessionId)
        => _inFlightSessions.TryAdd(sessionId, 0);

    public void ReleaseInFlight(string sessionId)
        => _inFlightSessions.TryRemove(sessionId, out _);

    private sealed class ActorWindow
    {
        public object SyncRoot { get; } = new();
        public Queue<DateTimeOffset> Timestamps { get; } = new();
    }
}
