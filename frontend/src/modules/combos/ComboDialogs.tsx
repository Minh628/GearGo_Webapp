import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router";
import Icon from "../../components/Icon";
import type { XuLyXungDotLich } from "../../services/api/rentalCartApi";

interface ComboDialogsProps {
  conflictOpen: boolean;
  conflictMessage: string;
  authPromptOpen: boolean;
  onResolveConflict: (mode: XuLyXungDotLich) => void;
  onDismissConflict: () => void;
  onDismissAuthPrompt: () => void;
}

/**
 * 2 hộp thoại phụ của màn /combos: xử lý xung đột lịch giỏ 409 và nhắc đăng nhập cho khách vãng lai.
 */
export function ComboDialogs({
  conflictOpen,
  conflictMessage,
  authPromptOpen,
  onResolveConflict,
  onDismissConflict,
  onDismissAuthPrompt,
}: ComboDialogsProps) {
  const navigate = useNavigate();
  const location = useLocation();

  // Đóng dialog bằng phím Escape theo chuẩn a11y
  useEffect(() => {
    if (!conflictOpen && !authPromptOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (conflictOpen) onDismissConflict();
      if (authPromptOpen) onDismissAuthPrompt();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [conflictOpen, authPromptOpen, onDismissConflict, onDismissAuthPrompt]);

  return (
    <>
      {conflictOpen && (
        <div className="cb-modal-backdrop" role="presentation" onClick={onDismissConflict}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cb-conflict-title"
            className="cb-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="cb-modal-head">
              <Icon name="calendar" size={20} />
              <h4 id="cb-conflict-title">Xung đột lịch thuê với giỏ hàng hiện tại</h4>
            </div>
            <p className="cb-modal-desc">{conflictMessage}</p>
            <div className="cb-modal-actions">
              <button
                type="button"
                onClick={() => onResolveConflict("ThayThe")}
                className="cb-modal-btn-primary"
              >
                Thay thế lịch giỏ bằng lịch combo
              </button>
              <button
                type="button"
                onClick={() => onResolveConflict("GiuHienTai")}
                className="cb-modal-btn-secondary"
              >
                Giữ lịch giỏ hiện tại
              </button>
              <button type="button" onClick={onDismissConflict} className="cb-modal-btn-ghost">
                Hủy
              </button>
            </div>
          </div>
        </div>
      )}

      {authPromptOpen && (
        <div className="cb-modal-backdrop" role="presentation" onClick={onDismissAuthPrompt}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cb-auth-title"
            className="cb-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="cb-modal-head">
              <Icon name="user" size={20} />
              <h4 id="cb-auth-title">Đăng nhập để thêm trọn bộ vào giỏ thuê</h4>
            </div>
            <p className="cb-modal-desc">
              Bạn cần đăng nhập tài khoản khách hàng để hệ thống kiểm tra tồn kho nguyên tử và giữ đồng bộ cả bộ combo trong giỏ thuê.
            </p>
            <div className="cb-modal-actions">
              <button
                type="button"
                onClick={() => navigate("/login", { state: { from: location } })}
                className="cb-modal-btn-primary"
              >
                Đăng nhập ngay
              </button>
              <button type="button" onClick={onDismissAuthPrompt} className="cb-modal-btn-ghost">
                Để sau
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
