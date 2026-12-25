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
    private const int SweepActorThreshold = 512;

    private readonly TimeProvider _timeProvider;
    private readonly ConcurrentDictionary<string, ActorWindow> _windows = new(StringComparer.Ordinal);
    private readonly ConcurrentDictionary<string, byte> _inFlightSessions = new(StringComparer.Ordinal);
    private long _lastSweepUtcTicks;

    public ChatbotRateLimiter(TimeProvider? timeProvider = null)
    {
        _timeProvider = timeProvider ?? TimeProvider.System;
        _lastSweepUtcTicks = _timeProvider.GetUtcNow().UtcTicks;
    }

    public int TrackedActorCount => _windows.Count;

    public bool TryConsumeRateLimit(string actorKey, int maxRequestsPerMinute, out int retryAfterSeconds)
    {
        retryAfterSeconds = 0;
        var limit = Math.Max(1, maxRequestsPerMinute);
        var now = _timeProvider.GetUtcNow();
        TrySweepExpiredWindows(now);

        while (true)
        {
            var window = _windows.GetOrAdd(actorKey, _ => new ActorWindow());
            lock (window.SyncRoot)
            {
                // Nếu window vừa bị sweep xóa khỏi dictionary bởi luồng khác, lấy lại instance mới
                if (window.Removed)
                    continue;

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
    }

    public bool TryAcquireInFlight(string sessionId)
        => _inFlightSessions.TryAdd(sessionId, 0);

    public void ReleaseInFlight(string sessionId)
        => _inFlightSessions.TryRemove(sessionId, out _);

    /// <summary>
    /// Dọn định kỳ các actorKey hết hạn 60s để tránh phình bộ nhớ khi nhiều IP ẩn danh gửi request.
    /// Kiểm tra lại bên trong lock và dùng TryRemove theo cặp (key, window) để tránh xóa nhầm window mới.
    /// </summary>
    private void TrySweepExpiredWindows(DateTimeOffset now)
    {
        var lastTicks = Interlocked.Read(ref _lastSweepUtcTicks);
        var elapsed = TimeSpan.FromTicks(now.UtcTicks - lastTicks);
        if (elapsed < Window && _windows.Count < SweepActorThreshold)
            return;

        if (Interlocked.CompareExchange(ref _lastSweepUtcTicks, now.UtcTicks, lastTicks) != lastTicks)
            return;

        foreach (var kvp in _windows)
        {
            var win = kvp.Value;
            lock (win.SyncRoot)
            {
                while (win.Timestamps.Count > 0 && now - win.Timestamps.Peek() >= Window)
                    win.Timestamps.Dequeue();

                if (win.Timestamps.Count == 0 && _windows.TryRemove(KeyValuePair.Create(kvp.Key, win)))
                    win.Removed = true;
            }
        }
    }

    private sealed class ActorWindow
    {
        public object SyncRoot { get; } = new();
        public Queue<DateTimeOffset> Timestamps { get; } = new();
        public bool Removed { get; set; }
    }
}
