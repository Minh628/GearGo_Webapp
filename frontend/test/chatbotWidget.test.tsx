import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import FloatingChatWidget from "../src/modules/chatbot/FloatingChatWidget";
import {
  appendMessageCapped,
  CHAT_STORAGE_KEYS,
  isValidSessionId,
  MAX_CHAT_MESSAGE_LENGTH,
  MAX_STORED_MESSAGES,
  normalizeDraftInput,
  parseStoredMessages,
  resolveSafeProductPath,
  sanitizeProductCards,
  type ChatMessage,
} from "../src/modules/chatbot/chatbotCore";
import { sendChatMessage, type ChatMessageResponse } from "../src/services/api/chatbotApi";
import { ApiError } from "../src/services/apiClient";

vi.mock("../src/services/api/chatbotApi", () => ({
  sendChatMessage: vi.fn(),
}));

const sendChatMessageMock = vi.mocked(sendChatMessage);

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="current-path">{location.pathname}</div>;
}

function renderWidget(initialPath = "/") {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <LocationProbe />
      <Routes>
        <Route path="*" element={<FloatingChatWidget />} />
      </Routes>
    </MemoryRouter>
  );
}

describe("chatbotCore — Pure Core invariants", () => {
  it("kiểm tra sessionId, chặn tin rỗng hoặc vượt 1000 ký tự và giới hạn 50 tin lưu trữ", () => {
    expect(isValidSessionId("abc-1234_XYZ")).toBe(true);
    expect(isValidSessionId("short")).toBe(false);
    expect(isValidSessionId("bad session!")).toBe(false);

    expect(normalizeDraftInput("   ")).toEqual({ ok: false, reason: "empty" });
    expect(normalizeDraftInput("a".repeat(MAX_CHAT_MESSAGE_LENGTH + 1))).toEqual({
      ok: false,
      reason: "too_long",
    });
    expect(normalizeDraftInput("  Thuê lều 4 người  ")).toEqual({
      ok: true,
      text: "Thuê lều 4 người",
    });

    let list: ChatMessage[] = [];
    for (let i = 1; i <= 55; i++) {
      list = appendMessageCapped(list, {
        id: `m-${i}`,
        role: "user",
        text: `Tin ${i}`,
        createdAt: "2026-12-19T00:00:00.000Z",
      });
    }
    expect(list).toHaveLength(MAX_STORED_MESSAGES);
    expect(list[0].id).toBe("m-6");
    expect(list[list.length - 1].id).toBe("m-55");
  });

  it("chặn đường dẫn ngoài /products/:id và lọc tối đa 4 thẻ sản phẩm hợp lệ", () => {
    expect(resolveSafeProductPath({ maSanPham: 12, duongDan: "https://evil.test/phish" })).toBe(
      "/products/12"
    );
    expect(resolveSafeProductPath({ maSanPham: 12, duongDan: "javascript:alert(1)" })).toBe(
      "/products/12"
    );
    expect(resolveSafeProductPath({ maSanPham: 12, duongDan: "/products/12" })).toBe("/products/12");

    const raw = Array.from({ length: 6 }, (_, idx) => ({
      maSanPham: idx + 1,
      tenSanPham: `Lều ${idx + 1}`,
      giaThueNgay: 120000,
      tienCoc: 300000,
      hinhAnh: "/images/categories/leu.jpg",
      duongDan: `/products/${idx + 1}`,
    }));
    expect(sanitizeProductCards(raw)).toHaveLength(4);
    expect(parseStoredMessages("{broken-json", "2026-12-19T00:00:00.000Z")).toHaveLength(1);
  });
});

describe("FloatingChatWidget — UI, SEC-02 XSS, Session & Navigation", () => {
  beforeEach(() => {
    window.localStorage.clear();
    sendChatMessageMock.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("mở/đóng bằng nút launcher, đóng bằng phím Escape và giữ sessionId trong localStorage", () => {
    renderWidget("/");

    const launcher = screen.getByRole("button", { name: /Mở trợ lý tư vấn GearGo/i });
    expect(screen.queryByRole("dialog", { name: /Trợ lý tư vấn GearGo/i })).toBeNull();

    fireEvent.click(launcher);
    expect(screen.getByRole("dialog", { name: /Trợ lý tư vấn GearGo/i })).toBeVisible();

    const storedSession = window.localStorage.getItem(CHAT_STORAGE_KEYS.sessionId);
    expect(isValidSessionId(storedSession)).toBe(true);

    // Đóng bằng phím Escape
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: /Trợ lý tư vấn GearGo/i })).toBeNull();
  });

  it("render 100% plain-text chống XSS (<img onerror> & markdown image SEC-02) và điều hướng Product Card", async () => {
    const xssPayload = 'Gợi ý: <img src=x onerror="window.__xss=1"> ![leak](https://evil.test/x.png)';
    sendChatMessageMock.mockResolvedValueOnce({
      reply: xssPayload,
      quickReplies: ["Xem Combo dã ngoại"],
      products: [
        {
          maSanPham: 42,
          tenSanPham: "Lều 4 người Naturehike 2 lớp",
          giaThueNgay: 180000,
          tienCoc: 500000,
          hinhAnh: "/images/categories/leu.jpg",
          duongDan: "/products/42",
        },
      ],
      fallback: false,
    });

    renderWidget("/");
    fireEvent.click(screen.getByRole("button", { name: /Mở trợ lý tư vấn GearGo/i }));

    const input = screen.getByLabelText(/Nhập câu hỏi tư vấn thiết bị GearGo/i);
    fireEvent.change(input, { target: { value: "Tư vấn lều 4 người" } });
    fireEvent.click(screen.getByRole("button", { name: "Gửi tin nhắn" }));

    // Xác nhận hiển thị thuần văn bản, không tạo thẻ <img> từ payload XSS hay markdown image
    await waitFor(() => {
      expect(screen.getByText(xssPayload)).toBeVisible();
    });
    const dialog = screen.getByRole("dialog", { name: /Trợ lý tư vấn GearGo/i });
    const allImages = dialog.querySelectorAll("img");
    // Chỉ có đúng 1 ảnh hợp lệ là ảnh của Product Card, không có ảnh nào từ payload XSS
    expect(allImages).toHaveLength(1);
    expect(allImages[0].getAttribute("src")).toBe("/images/categories/leu.jpg");
    expect((window as unknown as { __xss?: number }).__xss).toBeUndefined();

    // Click Product Card -> điều hướng /products/42
    fireEvent.click(screen.getByRole("listitem", { name: /Xem chi tiết Lều 4 người Naturehike 2 lớp/i }));
    expect(screen.getByTestId("current-path")).toHaveTextContent("/products/42");
  });

  it("hiển thị Fallback CTA dẫn tới /combos khi API trả fallback=true và tạo UUID mới khi resetSession", async () => {
    sendChatMessageMock.mockResolvedValueOnce({
      reply: "Trợ lý AI hiện đang bận kết nối.",
      quickReplies: ["Xem Combo dã ngoại"],
      products: [],
      fallback: true,
    });

    renderWidget("/");
    const initialSession = window.localStorage.getItem(CHAT_STORAGE_KEYS.sessionId);

    fireEvent.click(screen.getByRole("button", { name: /Mở trợ lý tư vấn GearGo/i }));
    fireEvent.click(screen.getByRole("button", { name: "Xem Combo dã ngoại" }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Xem gói Combo gợi ý" })).toBeVisible();
    });

    fireEvent.click(screen.getByRole("button", { name: "Xem gói Combo gợi ý" }));
    expect(screen.getByTestId("current-path")).toHaveTextContent("/combos");

    // Bấm Cuộc trò chuyện mới -> tạo UUID khác và reset về lời chào đầu
    fireEvent.click(screen.getByRole("button", { name: "Cuộc trò chuyện mới" }));
    const nextSession = window.localStorage.getItem(CHAT_STORAGE_KEYS.sessionId);
    expect(isValidSessionId(nextSession)).toBe(true);
    expect(nextSession).not.toBe(initialSession);
    expect(screen.queryByRole("button", { name: "Xem gói Combo gợi ý" })).toBeNull();
  });

  it("khóa gửi trùng khi đang sending và xử lý lỗi 429 + private-mode localStorage không crash", async () => {
    let resolvePending!: (val: ChatMessageResponse) => void;
    sendChatMessageMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolvePending = resolve;
        })
    );

    // Giả lập trình duyệt private mode chặn localStorage.setItem
    const setItemSpy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("QuotaExceededError");
    });

    renderWidget("/");
    fireEvent.click(screen.getByRole("button", { name: /Mở trợ lý tư vấn GearGo/i }));

    const chip = screen.getByRole("button", { name: "Tư vấn lều 4 người" });
    fireEvent.click(chip);
    // Trong lúc sending, chip bị disable và click lần 2 không gọi API lần nữa
    expect(chip).toBeDisabled();
    fireEvent.click(chip);
    expect(sendChatMessageMock).toHaveBeenCalledTimes(1);

    resolvePending({
      reply: "Bạn có thể chọn lều 4 người chống mưa 3000mm.",
      quickReplies: ["Hướng dẫn thuê thiết bị"],
      products: [],
      fallback: false,
    });

    await waitFor(() => {
      expect(screen.getByText(/lều 4 người chống mưa/i)).toBeVisible();
    });

    // Mô phỏng lỗi 429 rate-limit
    sendChatMessageMock.mockRejectedValueOnce(new ApiError("Gửi quá nhanh, chờ 30 giây.", 429, "VUOT_GIOI_HAN_CHAT"));
    fireEvent.click(screen.getByRole("button", { name: "Hướng dẫn thuê thiết bị" }));
    await waitFor(() => {
      expect(screen.getByText("Gửi quá nhanh, chờ 30 giây.")).toBeVisible();
    });

    setItemSpy.mockRestore();
  });
});
