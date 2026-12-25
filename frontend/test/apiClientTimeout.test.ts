import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiClient, DEFAULT_TIMEOUT_MS } from "../src/services/apiClient";
import { sendChatMessage } from "../src/services/api/chatbotApi";

function mockHangingFetch() {
  return vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
    return new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (signal?.aborted) {
        reject(new DOMException("Aborted", "AbortError"));
        return;
      }
      signal?.addEventListener(
        "abort",
        () => reject(new DOMException("Aborted", "AbortError")),
        { once: true }
      );
    });
  });
}

describe("apiClient AbortController timeout (TASK-04)", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("T04-A01: apiClient.get treo quá 15s phải abort fetch và ném ApiError(408, REQUEST_TIMEOUT)", async () => {
    const fetchMock = mockHangingFetch();
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const promise = apiClient.get("/api/san-pham");
    const assertion = expect(promise).rejects.toMatchObject({
      name: "ApiError",
      status: 408,
      code: "REQUEST_TIMEOUT",
    });

    await vi.advanceTimersByTimeAsync(DEFAULT_TIMEOUT_MS);
    await assertion;
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("T04-A02: sendChatMessage giữ kết nối qua 20s và chỉ abort đúng ở 35s", async () => {
    const fetchMock = mockHangingFetch();
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    let settled = false;
    const promise = sendChatMessage({ sessionId: "sess_timeout_1", message: "Lều dưới 500k" }).catch((err) => {
      settled = true;
      throw err;
    });

    // Ở 20s chưa được abort (khớp ngân sách FE 35s > BE 30s > n8n <= 25s)
    await vi.advanceTimersByTimeAsync(20_000);
    expect(settled).toBe(false);

    const assertion = expect(promise).rejects.toBeInstanceOf(ApiError);
    await vi.advanceTimersByTimeAsync(15_000);
    await assertion;
    await expect(promise).rejects.toMatchObject({ status: 408, code: "REQUEST_TIMEOUT" });
  });

  it("Phản hồi nhanh trong ngưỡng timeout phải dọn sạch timer và trả dữ liệu bình thường", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    ) as unknown as typeof fetch;

    const res = await apiClient.get<{ ok: boolean }>("/api/health");
    expect(res.status).toBe(200);
    expect(res.data).toEqual({ ok: true });
    expect(vi.getTimerCount()).toBe(0);
  });
});
