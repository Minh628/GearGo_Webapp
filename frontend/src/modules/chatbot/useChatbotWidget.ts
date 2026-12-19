/**
 * useChatbotWidget.ts - Imperative Shell quản lý trạng thái hội thoại, localStorage an toàn,
 * sessionId UUID, gửi tin nhắn chống double-submit và phím tắt Escape đóng popup.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { sendChatMessage } from "../../services/api/chatbotApi";
import {
  appendMessageCapped,
  buildAssistantMessageFromResponse,
  CHAT_STORAGE_KEYS,
  createMessageId,
  createWelcomeMessage,
  DEFAULT_QUICK_REPLIES,
  formatChatErrorMessage,
  generateSessionId,
  isValidSessionId,
  MAX_STORED_MESSAGES,
  normalizeDraftInput,
  parseStoredMessages,
  type ChatMessage,
  type ChatWidgetStatus,
} from "./chatbotCore";

function safeStorageGet(key: string): string | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    return window.localStorage.getItem(key);
  } catch {
    // Chế độ ẩn danh/sandbox có thể chặn localStorage — tuyệt đối không crash widget
    return null;
  }
}

function safeStorageSet(key: string, value: string): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.setItem(key, value);
  } catch {
    // Bỏ qua lỗi quota hoặc private mode
  }
}

function createBrowserSessionId(): string {
  const uuidFn =
    typeof globalThis !== "undefined" &&
    typeof globalThis.crypto?.randomUUID === "function"
      ? () => globalThis.crypto.randomUUID()
      : undefined;
  return generateSessionId(uuidFn);
}

function loadOrCreateSessionId(): string {
  const existing = safeStorageGet(CHAT_STORAGE_KEYS.sessionId);
  if (isValidSessionId(existing)) return existing;
  const fresh = createBrowserSessionId();
  safeStorageSet(CHAT_STORAGE_KEYS.sessionId, fresh);
  return fresh;
}

export interface UseChatbotWidgetResult {
  isOpen: boolean;
  setIsOpen: (open: boolean | ((prev: boolean) => boolean)) => void;
  status: ChatWidgetStatus;
  sessionId: string;
  messages: ChatMessage[];
  sendMessage: (rawText: string) => Promise<void>;
  resetSession: () => void;
}

export function useChatbotWidget(): UseChatbotWidgetResult {
  const [isOpen, setIsOpen] = useState(false);
  const [status, setStatus] = useState<ChatWidgetStatus>("idle");
  const [sessionId, setSessionId] = useState<string>(() => loadOrCreateSessionId());
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    parseStoredMessages(safeStorageGet(CHAT_STORAGE_KEYS.messages), new Date().toISOString())
  );

  // Ref chống gửi chồng request (khớp SEC-08 1 in-flight/sessionId) và bỏ qua phản hồi của phiên cũ sau khi reset
  const inFlightRef = useRef(false);
  const requestSeqRef = useRef(0);
  const msgCounterRef = useRef(1);

  // Lưu lịch sử tin nhắn tối đa 50 tin vào localStorage (try/catch an toàn)
  useEffect(() => {
    try {
      const capped = messages.slice(-MAX_STORED_MESSAGES);
      safeStorageSet(CHAT_STORAGE_KEYS.messages, JSON.stringify(capped));
    } catch {
      // Bỏ qua lỗi serialize
    }
  }, [messages]);

  // Đảm bảo sessionId luôn được lưu lại sau mỗi lần reset
  useEffect(() => {
    safeStorageSet(CHAT_STORAGE_KEYS.sessionId, sessionId);
  }, [sessionId]);

  // Phím tắt Escape đóng popup khi đang mở
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  const sendMessage = useCallback(
    async (rawText: string) => {
      if (inFlightRef.current) return;

      const normalized = normalizeDraftInput(rawText);
      if (!normalized.ok) return;

      const now = Date.now();
      const userMsg: ChatMessage = {
        id: createMessageId("user", now, msgCounterRef.current++),
        role: "user",
        text: normalized.text,
        createdAt: new Date(now).toISOString(),
      };

      inFlightRef.current = true;
      const mySeq = ++requestSeqRef.current;
      const activeSessionId = sessionId;

      setStatus("sending");
      setMessages((prev) => appendMessageCapped(prev, userMsg, MAX_STORED_MESSAGES));

      try {
        const res = await sendChatMessage({
          sessionId: activeSessionId,
          message: normalized.text,
        });

        // Nếu người dùng đã bấm "Cuộc trò chuyện mới" trong lúc chờ, bỏ qua phản hồi cũ
        if (requestSeqRef.current !== mySeq) return;

        const replyNow = Date.now();
        const { message, nextStatus } = buildAssistantMessageFromResponse(
          res,
          createMessageId("assistant", replyNow, msgCounterRef.current++),
          new Date(replyNow).toISOString()
        );
        setMessages((prev) => appendMessageCapped(prev, message, MAX_STORED_MESSAGES));
        setStatus(nextStatus);
      } catch (err) {
        if (requestSeqRef.current !== mySeq) return;

        const errNow = Date.now();
        const { text, isRateLimit } = formatChatErrorMessage(err);
        const errorMsg: ChatMessage = {
          id: createMessageId("assistant", errNow, msgCounterRef.current++),
          role: "assistant",
          text,
          createdAt: new Date(errNow).toISOString(),
          quickReplies: [...DEFAULT_QUICK_REPLIES],
          isFallback: !isRateLimit,
          isError: true,
        };
        setMessages((prev) => appendMessageCapped(prev, errorMsg, MAX_STORED_MESSAGES));
        setStatus(isRateLimit ? "error" : "fallback");
      } finally {
        if (requestSeqRef.current === mySeq) {
          inFlightRef.current = false;
        }
      }
    },
    [sessionId]
  );

  const resetSession = useCallback(() => {
    // Vô hiệu hóa mọi request đang bay của phiên cũ để không ghi đè cuộc trò chuyện mới
    requestSeqRef.current += 1;
    inFlightRef.current = false;

    const freshSessionId = createBrowserSessionId();
    const welcome = createWelcomeMessage(new Date().toISOString());
    setSessionId(freshSessionId);
    setMessages([welcome]);
    setStatus("idle");
    safeStorageSet(CHAT_STORAGE_KEYS.sessionId, freshSessionId);
    safeStorageSet(CHAT_STORAGE_KEYS.messages, JSON.stringify([welcome]));
  }, []);

  return {
    isOpen,
    setIsOpen,
    status,
    sessionId,
    messages,
    sendMessage,
    resetSession,
  };
}
