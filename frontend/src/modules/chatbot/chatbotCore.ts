/**
 * chatbotCore.ts - Lõi nghiệp vụ thuần túy (0 React, 0 DOM, 0 I/O) cho Floating AI Chatbot Widget.
 * Gom kiểu dữ liệu công khai, hằng số giới hạn, kiểm tra bất biến và chuẩn hóa payload.
 */

import type { ChatMessageResponse, ChatProductCardDto } from "../../services/api/chatbotApi";

export type ChatMessageRole = "assistant" | "user";

/** Trạng thái máy trạng thái đơn trị — tránh cờ boolean mâu thuẫn (Make Illegal States Unrepresentable). */
export type ChatWidgetStatus = "idle" | "sending" | "fallback" | "error";

export interface ChatMessage {
  id: string;
  role: ChatMessageRole;
  text: string;
  createdAt: string;
  quickReplies?: string[];
  products?: ChatProductCardDto[];
  isFallback?: boolean;
  isError?: boolean;
}

export const CHAT_STORAGE_KEYS = {
  sessionId: "geargo-chatbot-session-id",
  messages: "geargo-chatbot-messages",
} as const;

export const MAX_CHAT_MESSAGE_LENGTH = 1000;
export const MAX_STORED_MESSAGES = 50;
export const MAX_PRODUCT_CARDS = 4;

export const DEFAULT_QUICK_REPLIES: readonly string[] = [
  "Xem Combo dã ngoại",
  "Tư vấn lều 4 người",
  "Chính sách đặt cọc & hủy đơn",
  "Hướng dẫn thuê thiết bị",
];

export const WELCOME_MESSAGE_TEXT =
  "Xin chào! Mình là trợ lý GearGo. Mình có thể tư vấn lều trại, túi ngủ, combo dã ngoại, giá thuê và chính sách đặt cọc/hủy đơn cho chuyến đi của bạn.";

export const CLIENT_FALLBACK_TEXT =
  "Trợ lý AI hiện đang bận kết nối. Bạn có thể xem nhanh các gói Combo gợi ý sẵn hoặc khám phá danh mục thiết bị GearGo ngay bên dưới.";

const SESSION_ID_REGEX = /^[A-Za-z0-9_-]{8,64}$/;
const SAFE_PRODUCT_PATH_REGEX = /^\/products\/[A-Za-z0-9_-]+$/;

/**
 * Kiểm tra mã phiên chat khớp allowlist backend (8–64 ký tự chữ, số, '_', '-').
 */
export function isValidSessionId(value: string | null | undefined): value is string {
  if (!value) return false;
  return SESSION_ID_REGEX.test(value.trim());
}

/**
 * Tạo UUID phiên chat hợp lệ (ưu tiên crypto.randomUUID, có fallback thuần khi môi trường thiếu crypto).
 */
export function generateSessionId(uuidGenerator?: () => string): string {
  if (uuidGenerator) {
    const generated = uuidGenerator().trim();
    if (isValidSessionId(generated)) return generated;
  }
  const randomPart = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  return `gg-chat-${randomPart}`.slice(0, 64);
}

/**
 * Tạo ID tin nhắn nội bộ duy nhất cho danh sách hiển thị.
 */
export function createMessageId(prefix: ChatMessageRole, nowMs: number, seq: number): string {
  return `${prefix}-${nowMs}-${seq}`;
}

/**
 * Tạo tin nhắn chào mặc định cho phiên chat mới.
 */
export function createWelcomeMessage(nowIso: string): ChatMessage {
  return {
    id: "welcome-initial",
    role: "assistant",
    text: WELCOME_MESSAGE_TEXT,
    createdAt: nowIso,
    quickReplies: [...DEFAULT_QUICK_REPLIES],
  };
}

/**
 * Chuẩn hóa & xác thực nội dung người dùng trước khi gửi: trim khoảng trắng thừa và giới hạn 1000 ký tự.
 */
export function normalizeDraftInput(raw: string): { ok: true; text: string } | { ok: false; reason: "empty" | "too_long" } {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { ok: false, reason: "empty" };
  }
  if (trimmed.length > MAX_CHAT_MESSAGE_LENGTH) {
    return { ok: false, reason: "too_long" };
  }
  return { ok: true, text: trimmed };
}

/**
 * Nối thêm tin nhắn mới và giữ trần tối đa MAX_STORED_MESSAGES (50 tin gần nhất).
 */
export function appendMessageCapped(
  messages: readonly ChatMessage[],
  nextMessage: ChatMessage,
  maxItems = MAX_STORED_MESSAGES
): ChatMessage[] {
  const combined = [...messages, nextMessage];
  if (combined.length <= maxItems) return combined;
  return combined.slice(combined.length - maxItems);
}

/**
 * Đảm bảo đường dẫn sản phẩm luôn nằm trong route nội bộ `/products/:id`, chặn mọi URL ngoài hoặc scheme lạ.
 */
export function resolveSafeProductPath(card: Pick<ChatProductCardDto, "maSanPham" | "duongDan">): string {
  const rawPath = (card.duongDan ?? "").trim();
  if (SAFE_PRODUCT_PATH_REGEX.test(rawPath)) {
    return rawPath;
  }
  return `/products/${encodeURIComponent(String(card.maSanPham))}`;
}

/**
 * Lọc danh sách sản phẩm gợi ý hợp lệ (tối đa 4 thẻ, có mã và tên hợp lệ).
 */
export function sanitizeProductCards(cards: readonly ChatProductCardDto[] | undefined | null): ChatProductCardDto[] {
  if (!Array.isArray(cards)) return [];
  const valid: ChatProductCardDto[] = [];
  for (const card of cards) {
    if (!card || typeof card.maSanPham !== "number" || card.maSanPham <= 0) continue;
    const ten = typeof card.tenSanPham === "string" ? card.tenSanPham.trim() : "";
    if (!ten) continue;
    valid.push({
      maSanPham: card.maSanPham,
      tenSanPham: ten,
      giaThueNgay: Number.isFinite(Number(card.giaThueNgay)) ? Number(card.giaThueNgay) : 0,
      tienCoc: Number.isFinite(Number(card.tienCoc)) ? Number(card.tienCoc) : 0,
      hinhAnh: typeof card.hinhAnh === "string" ? card.hinhAnh : "",
      duongDan: resolveSafeProductPath(card),
    });
    if (valid.length >= MAX_PRODUCT_CARDS) break;
  }
  return valid;
}

/**
 * Chuẩn hóa phản hồi từ API thành ChatMessage plain-text kèm trạng thái máy trạng thái tương ứng.
 */
export function buildAssistantMessageFromResponse(
  response: ChatMessageResponse | null | undefined,
  id: string,
  nowIso: string
): { message: ChatMessage; nextStatus: "idle" | "fallback" } {
  const rawReply = typeof response?.reply === "string" ? response.reply.trim() : "";
  const isFallback = Boolean(response?.fallback) || rawReply.length === 0;
  const quickReplies = Array.isArray(response?.quickReplies)
    ? response.quickReplies
        .filter((q): q is string => typeof q === "string" && q.trim().length > 0)
        .map((q) => q.trim())
        .slice(0, 4)
    : [];
  const products = sanitizeProductCards(response?.products);

  return {
    nextStatus: isFallback ? "fallback" : "idle",
    message: {
      id,
      role: "assistant",
      text: rawReply || CLIENT_FALLBACK_TEXT,
      createdAt: nowIso,
      quickReplies: quickReplies.length > 0 ? quickReplies : [...DEFAULT_QUICK_REPLIES],
      products: products.length > 0 ? products : undefined,
      isFallback,
    },
  };
}

/**
 * Giải mã an toàn lịch sử tin nhắn từ localStorage; bỏ qua dữ liệu hỏng để không làm vỡ widget.
 */
export function parseStoredMessages(rawJson: string | null, fallbackNowIso: string): ChatMessage[] {
  if (!rawJson) return [createWelcomeMessage(fallbackNowIso)];
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [createWelcomeMessage(fallbackNowIso)];
    }
    const valid: ChatMessage[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const obj = item as Partial<ChatMessage>;
      if ((obj.role !== "assistant" && obj.role !== "user") || typeof obj.text !== "string") continue;
      const text = obj.text.trim();
      if (!text) continue;
      valid.push({
        id: typeof obj.id === "string" && obj.id ? obj.id : `restored-${valid.length}`,
        role: obj.role,
        text,
        createdAt: typeof obj.createdAt === "string" && obj.createdAt ? obj.createdAt : fallbackNowIso,
        quickReplies: Array.isArray(obj.quickReplies)
          ? obj.quickReplies.filter((q): q is string => typeof q === "string" && q.trim().length > 0).slice(0, 4)
          : undefined,
        products: sanitizeProductCards(obj.products),
        isFallback: Boolean(obj.isFallback),
        isError: Boolean(obj.isError),
      });
    }
    if (valid.length === 0) return [createWelcomeMessage(fallbackNowIso)];
    return valid.slice(-MAX_STORED_MESSAGES);
  } catch {
    return [createWelcomeMessage(fallbackNowIso)];
  }
}

/**
 * Chuẩn hóa thông báo lỗi thân thiện cho người dùng (không lộ stacktrace hoặc chi tiết kỹ thuật).
 */
export function formatChatErrorMessage(err: unknown): { text: string; isRateLimit: boolean } {
  if (err && typeof err === "object") {
    const apiErr = err as { status?: number; message?: string; code?: string };
    if (apiErr.status === 429 || apiErr.code === "VUOT_GIOI_HAN_CHAT") {
      return {
        text: apiErr.message || "Bạn đang gửi tin nhắn quá nhanh. Vui lòng đợi ít giây rồi thử lại nhé.",
        isRateLimit: true,
      };
    }
    if (apiErr.status === 400 && apiErr.message) {
      return { text: apiErr.message, isRateLimit: false };
    }
  }
  return {
    text: CLIENT_FALLBACK_TEXT,
    isRateLimit: false,
  };
}
