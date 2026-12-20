import { useState } from "react";
import { useApp } from "../../context/AppContext";
import Icon from "../../components/Icon";
import ConfirmModal from "../../components/ui/ConfirmModal";
import type { Role } from "../../types";

export default function DemoRoleBanner() {
  const { role, setRole, newOrderId, resetDemo, realApi } = useApp();
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  // Khi kết nối Backend thật, ẩn hoàn toàn thanh chuyển vai trò demo & reset dữ liệu giả
  if (realApi) return null;

  return (
    <div className="bg-[var(--bg-stone)] border-b border-[var(--line-hair)] py-1.5 px-4 text-xs text-[var(--ink-primary)]">
      <div className="max-w-[1280px] mx-auto flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 text-[0.72rem]">
          <span className="inline-flex items-center gap-1.5 font-medium text-[var(--ink-primary)]">
            <Icon name="shield" size={14} />
            <span>Chế độ demo — {role === "customer" ? "Khách hàng" : role === "staff" ? "Nhân viên" : "Quản trị viên"}</span>
          </span>
          <span className="text-[var(--line-strong)]">|</span>
          <span className="text-[var(--ink-muted)] hidden sm:inline">Dữ liệu mô phỏng tại trình duyệt</span>
          {newOrderId && (
            <span className="font-mono-num text-[var(--status-ok)] font-medium bg-[var(--status-ok-bg)] px-2 py-0.5 rounded-[var(--radius-tag)] border border-[#CEE3D7]">
              Đơn mới: {newOrderId}
            </span>
          )}
        </div>

        {/* Role Quick Switcher & Reset */}
        <div className="flex items-center gap-2 ml-auto">
          <div className="flex items-center gap-1 bg-white p-0.5 rounded-[var(--radius-control)] border border-[var(--line-hair)]">
            <span className="text-[0.68rem] text-[var(--ink-muted)] px-1.5 font-medium hidden md:inline">Vai trò:</span>
            {(["customer", "staff", "admin"] as Role[]).map((r) => (
              <button
                key={r}
                onClick={() => setRole(r)}
                className={`px-2 py-0.5 rounded-[var(--radius-tag)] text-[0.72rem] font-medium transition-colors cursor-pointer ${
                  role === r
                    ? "bg-[var(--bg-ink)] text-white"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {r === "customer" ? "Khách" : r === "staff" ? "NV" : "Admin"}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="flex items-center gap-1 text-[0.72rem] font-medium text-[var(--status-out)] bg-[var(--status-out-bg)] hover:border-[var(--status-out)] border border-[#EBCACA] px-2 py-0.5 rounded-[var(--radius-control)] transition-colors cursor-pointer"
            title="Đặt lại toàn bộ dữ liệu demo"
          >
            <Icon name="refresh" size={12} />
            <span>Reset</span>
          </button>
        </div>
      </div>

      <ConfirmModal
        isOpen={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        onConfirm={() => {
          setConfirmResetOpen(false);
          resetDemo();
        }}
        title="Đặt lại dữ liệu demo"
        message="Đặt lại toàn bộ dữ liệu demo về trạng thái mặc định ban đầu?"
        confirmText="Đặt lại"
        isDanger
      />
    </div>
  );
}
