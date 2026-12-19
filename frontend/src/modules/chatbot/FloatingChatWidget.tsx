/**
 * FloatingChatWidget.tsx - Floating AI Chatbot Widget kiểu ChatBot.com gắn duy nhất trong PublicLayout.
 * Bảo mật SEC-02: render 100% plain-text React thuần (0 dangerouslySetInnerHTML, 0 markdown image/HTML).
 */

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useNavigate } from "react-router";
import Icon from "../../components/Icon";
import { ChatProductCards } from "./ChatProductCards";
import { MAX_CHAT_MESSAGE_LENGTH } from "./chatbotCore";
import { useChatbotWidget } from "./useChatbotWidget";

const MOBILE_BREAKPOINT_PX = 480;

export default function FloatingChatWidget() {
  const navigate = useNavigate();
  const { isOpen, setIsOpen, status, messages, sendMessage, resetSession } = useChatbotWidget();
  const [draft, setDraft] = useState("");

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const launcherRef = useRef<HTMLButtonElement | null>(null);
  const wasOpenRef = useRef(false);

  const isSending = status === "sending";
  const latestAssistant = [...messages].reverse().find((m) => m.role === "assistant");
  const activeQuickReplies = latestAssistant?.quickReplies ?? [];

  // Tự cuộn xuống cuối khi mở popup hoặc có tin nhắn mới
  useEffect(() => {
    if (!isOpen) return;
    listEndRef.current?.scrollIntoView?.({ behavior: "smooth", block: "end" });
  }, [isOpen, messages, isSending]);

  // Quản lý focus chuẩn a11y: mở popup -> focus ô nhập; đóng popup -> trả focus về nút launcher
  useEffect(() => {
    if (isOpen) {
      wasOpenRef.current = true;
      const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
      return () => window.clearTimeout(timer);
    }
    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      launcherRef.current?.focus();
    }
    return undefined;
  }, [isOpen]);

  const closeOnMobileAfterNavigate = () => {
    if (typeof window !== "undefined" && window.innerWidth <= MOBILE_BREAKPOINT_PX) {
      setIsOpen(false);
    }
  };

  const handleSubmit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (isSending) return;
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    await sendMessage(text);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void handleSubmit();
    }
  };

  const handleQuickReply = (chip: string) => {
    if (isSending) return;
    void sendMessage(chip);
  };

  const handleNavigateRoute = (path: "/combos" | "/products") => {
    navigate(path);
    closeOnMobileAfterNavigate();
  };

  const statusSubtitle =
    status === "sending"
      ? "Đang tìm thiết bị phù hợp..."
      : status === "fallback"
        ? "Chế độ gợi ý nhanh"
        : "Sẵn sàng tư vấn 24/7";

  return (
    <div className="cw-root" data-testid="floating-chatbot-widget">
      {isOpen && (
        <section
          id="geargo-chatbot-dialog"
          role="dialog"
          aria-label="Trợ lý tư vấn GearGo"
          aria-modal="false"
          className="cw-panel"
        >
          {/* Header xanh rừng thương hiệu GearGo */}
          <header className="cw-header">
            <div className="cw-header-brand">
              <span className="cw-avatar" aria-hidden="true">
                <Icon name="tent" size={18} />
              </span>
              <div className="cw-header-text">
                <h2 className="cw-title">Trợ lý GearGo</h2>
                <p className="cw-subtitle">
                  <span className={`cw-dot ${isSending ? "cw-dot-busy" : ""}`} aria-hidden="true" />
                  {statusSubtitle}
                </p>
              </div>
            </div>

            <div className="cw-header-actions">
              <button
                type="button"
                className="cw-icon-btn"
                onClick={resetSession}
                aria-label="Cuộc trò chuyện mới"
                title="Cuộc trò chuyện mới"
              >
                <Icon name="refresh" size={16} />
              </button>
              <button
                type="button"
                className="cw-icon-btn"
                onClick={() => setIsOpen(false)}
                aria-label="Đóng trợ lý tư vấn"
                title="Đóng (Esc)"
              >
                <Icon name="close" size={17} />
              </button>
            </div>
          </header>

          {/* Danh sách tin nhắn — SEC-02: render 100% plain-text React thuần */}
          <div className="cw-messages" role="log" aria-live="polite" aria-relevant="additions">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`cw-msg-row ${msg.role === "user" ? "cw-msg-user" : "cw-msg-assistant"}`}
              >
                <div
                  className={`cw-bubble ${
                    msg.role === "user"
                      ? "cw-bubble-user"
                      : msg.isError
                        ? "cw-bubble-error"
                        : "cw-bubble-assistant"
                  }`}
                >
                  <p className="cw-bubble-text">{msg.text}</p>
                </div>

                {msg.role === "assistant" && msg.products && msg.products.length > 0 && (
                  <ChatProductCards
                    products={msg.products}
                    onNavigateProduct={closeOnMobileAfterNavigate}
                  />
                )}

                {msg.role === "assistant" && msg.isFallback && (
                  <div className="cw-fallback-card" role="region" aria-label="Lối tắt gợi ý GearGo">
                    <p className="cw-fallback-heading">Khám phá nhanh không cần chờ:</p>
                    <div className="cw-fallback-actions">
                      <button
                        type="button"
                        className="cw-fallback-btn cw-fallback-btn-primary"
                        onClick={() => handleNavigateRoute("/combos")}
                      >
                        Xem gói Combo gợi ý
                      </button>
                      <button
                        type="button"
                        className="cw-fallback-btn cw-fallback-btn-secondary"
                        onClick={() => handleNavigateRoute("/products")}
                      >
                        Xem tất cả thiết bị
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}

            {isSending && (
              <div className="cw-msg-row cw-msg-assistant">
                <div
                  className="cw-bubble cw-bubble-assistant cw-typing"
                  role="status"
                  aria-label="Trợ lý đang soạn phản hồi"
                >
                  <span className="cw-typing-dot" />
                  <span className="cw-typing-dot" />
                  <span className="cw-typing-dot" />
                </div>
              </div>
            )}

            <div ref={listEndRef} />
          </div>

          {/* Gợi ý câu hỏi nhanh (Quick Replies) */}
          {activeQuickReplies.length > 0 && (
            <div className="cw-quick-replies" aria-label="Câu hỏi gợi ý nhanh">
              {activeQuickReplies.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  className="cw-chip"
                  disabled={isSending}
                  onClick={() => handleQuickReply(chip)}
                >
                  {chip}
                </button>
              ))}
            </div>
          )}

          {/* Ô nhập tin nhắn giới hạn 1000 ký tự */}
          <form className="cw-composer" onSubmit={handleSubmit}>
            <label htmlFor="geargo-chatbot-input" className="sr-only">
              Nhập câu hỏi tư vấn thiết bị GearGo
            </label>
            <textarea
              ref={inputRef}
              id="geargo-chatbot-input"
              className="cw-input"
              rows={1}
              maxLength={MAX_CHAT_MESSAGE_LENGTH}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Hỏi về lều, combo, giá thuê, tiền cọc..."
              disabled={isSending}
            />
            <button
              type="submit"
              className="cw-send-btn"
              disabled={isSending || draft.trim().length === 0}
              aria-label="Gửi tin nhắn"
              title="Gửi tin nhắn"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M22 2 11 13" />
                <path d="M22 2 15 22 11 13 2 9 22 2Z" />
              </svg>
            </button>
          </form>

          {draft.length >= 800 && (
            <div className="cw-char-counter" aria-live="polite">
              {draft.length}/{MAX_CHAT_MESSAGE_LENGTH} ký tự
            </div>
          )}
        </section>
      )}

      {/* Nút launcher tròn góc phải dưới */}
      <button
        ref={launcherRef}
        type="button"
        className={`cw-launcher ${isOpen ? "cw-launcher-open" : ""}`}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={isOpen ? "Đóng trợ lý tư vấn GearGo" : "Mở trợ lý tư vấn GearGo"}
        aria-expanded={isOpen}
        aria-controls="geargo-chatbot-dialog"
      >
        {isOpen ? (
          <Icon name="close" size={22} />
        ) : (
          <>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              <path d="M8 9h8" />
              <path d="M8 13h5" />
            </svg>
            <span className="cw-launcher-badge" aria-hidden="true" />
          </>
        )}
      </button>
    </div>
  );
}
