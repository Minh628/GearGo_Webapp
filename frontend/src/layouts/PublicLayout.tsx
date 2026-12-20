import React, { useState } from "react";
import { createPortal } from "react-dom";
import { NavLink, Outlet, useNavigate } from "react-router";
import { useApp } from "../context/AppContext";
import DemoRoleBanner from "./components/DemoRoleBanner";
import PublicHeader from "./components/PublicHeader";
import PublicFooter from "./components/PublicFooter";
import Icon from "../components/Icon";
import ConfirmModal from "../components/ui/ConfirmModal";
import UserProfileModal from "../components/UserProfileModal";
import FloatingChatWidget from "../modules/chatbot/FloatingChatWidget";

export interface PublicLayoutProps {
  children?: React.ReactNode;
}

export default function PublicLayout({ children }: PublicLayoutProps) {
  const app = useApp();
  const navigate = useNavigate();
  const {
    role,
    setRole,
    cart,
    currentUser,
    resetDemo
  } = app;

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showUserProfileModal, setShowUserProfileModal] = useState(false);

  const customerNavigation = [
    { label: "Thuê đồ", to: "/products", end: false },
    { label: "Cách thuê", to: "/", end: true },
    { label: "Combo", to: "/combos", end: false },
    { label: "Đơn thuê", to: "/orders", end: false },
    { label: "Tài khoản", to: "/profile", end: false },
  ];

  const navigateCustomer = (to: string) => {
    navigate(to);
    setMobileMenuOpen(false);
  };

  const totalCartQty = cart.reduce((sum, item) => sum + item.qty, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-paper)] text-[var(--ink-primary)] font-[family-name:var(--font-body)]">
      {/* 1. Top Demo Banner */}
      <DemoRoleBanner />

      {/* 2. Sticky Public Header */}
      <PublicHeader
        onOpenMobileMenu={() => setMobileMenuOpen(true)}
        onOpenUserProfile={() => setShowUserProfileModal(true)}
        onOpenResetConfirm={() => setShowResetConfirm(true)}
      />

      {/* 3. Mobile Navigation Drawer — render qua Portal ra document.body để thoát mọi stacking context */}
      {mobileMenuOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <>
            <div
              onClick={() => setMobileMenuOpen(false)}
              style={{
                position: "fixed",
                inset: 0,
                backgroundColor: "rgba(17, 17, 17, 0.42)",
                zIndex: 9998,
              }}
            />
            <aside
              id="mobile-nav-drawer"
              className="bg-white border-l border-[var(--line-hair)] p-5 flex flex-col overflow-y-auto"
              style={{
                position: "fixed",
                top: 0,
                bottom: 0,
                right: 0,
                width: "min(86vw, 320px)",
                zIndex: 9999,
              }}
              aria-label="Thanh menu di động"
            >
              <div className="flex justify-between items-center pb-4 border-b border-[var(--line-hair)] mb-3">
                <div className="font-[family-name:var(--font-display)] text-xl font-medium tracking-tight text-[var(--ink-primary)]">
                  GearGo
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Đóng menu"
                  className="w-8 h-8 rounded-[var(--radius-control)] border border-[var(--line-hair)] bg-[var(--bg-stone)] flex items-center justify-center text-[var(--ink-secondary)] cursor-pointer"
                >
                  <Icon name="close" size={16} />
                </button>
              </div>

              <div className="flex flex-col flex-1">
                {customerNavigation.map((item) => (
                  <NavLink
                    key={item.label}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `w-full text-left py-3.5 border-b border-[var(--line-hair)] font-[family-name:var(--font-display)] text-lg transition-colors no-underline ${
                        isActive
                          ? "text-[var(--ink-primary)] font-medium"
                          : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}

                <div className="pt-4 flex flex-col gap-2">
                  {totalCartQty > 0 && (
                    <button
                      type="button"
                      onClick={() => navigateCustomer("/cart")}
                      className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-[var(--radius-control)] bg-white text-[var(--ink-primary)] text-xs font-medium border border-[var(--line-ink)] cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Icon name="cart" size={15} /> Giỏ thuê
                      </span>
                      <span className="font-mono-num px-1.5 py-0.5 rounded-[var(--radius-tag)] bg-[var(--bg-stone-deep)] text-[var(--ink-primary)] text-[0.7rem]">
                        {totalCartQty}
                      </span>
                    </button>
                  )}

                  {currentUser && (currentUser.role === "admin" || currentUser.role === "staff") && (
                    <button
                      type="button"
                      onClick={() => navigateCustomer("/staff")}
                      className="w-full py-2.5 rounded-[var(--radius-control)] bg-[var(--accent-cobalt)] text-white text-xs font-medium cursor-pointer"
                    >
                      Về cổng vận hành (/staff)
                    </button>
                  )}

                  {!currentUser ? (
                    <button
                      type="button"
                      onClick={() => navigateCustomer("/login")}
                      className="w-full py-2.5 rounded-[var(--radius-control)] bg-[var(--bg-ink)] text-white text-xs font-medium cursor-pointer"
                    >
                      Đăng nhập tài khoản
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        setShowUserProfileModal(true);
                      }}
                      className="w-full py-2.5 rounded-[var(--radius-control)] bg-[var(--bg-stone)] text-[var(--ink-primary)] text-xs font-medium border border-[var(--line-hair)] cursor-pointer"
                    >
                      Hồ sơ: {currentUser.name}
                    </button>
                  )}
                </div>

                {/* Chỉ hiển thị bộ chuyển vai trò thử nghiệm khi chạy chế độ Demo */}
                {!app.realApi && (
                  <div className="mt-auto pt-4">
                    <div className="bg-[var(--bg-stone)] p-3 rounded-[var(--radius-control)] border border-[var(--line-hair)]">
                      <span className="text-[0.68rem] text-[var(--ink-muted)] font-medium block mb-2">Chuyển vai trò thử nghiệm:</span>
                      <div className="flex gap-1.5">
                        {(["customer", "staff", "admin"] as const).map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => {
                              setRole(r);
                              setMobileMenuOpen(false);
                            }}
                            className={`flex-1 py-1.5 rounded-[var(--radius-control)] text-[0.7rem] font-medium cursor-pointer ${
                              role === r
                                ? "bg-[var(--bg-ink)] text-white"
                                : "bg-white text-[var(--ink-secondary)] border border-[var(--line-hair)]"
                            }`}
                          >
                            {r === "customer" ? "Khách" : r === "staff" ? "NV" : "Admin"}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </aside>
          </>,
          document.body
        )}

      {/* 4. Page Main Content — min-w-0 ngăn flex column cho phép nội dung con kéo giãn chiều ngang trên mobile */}
      <main className="flex-1 flex flex-col min-w-0">
        {children ?? <Outlet />}
      </main>

      {/* 5. Public Footer */}
      <PublicFooter />

      {/* 5b. Floating AI Chatbot Widget — chỉ mount trong PublicLayout (tự ẩn ở /staff/*, /admin/*, /login, /register) */}
      <FloatingChatWidget />

      {/* 6. Global Modals for Public Layout */}
      <ConfirmModal
        isOpen={showResetConfirm}
        onClose={() => setShowResetConfirm(false)}
        onConfirm={() => {
          resetDemo();
          setShowResetConfirm(false);
        }}
        title="Đặt lại toàn bộ dữ liệu demo?"
        message="Đơn thuê, giao dịch, phiếu nhập và thay đổi thiết bị trong trình duyệt sẽ bị xóa hoàn toàn. Thao tác này không thể hoàn tác."
        confirmText="Đặt lại dữ liệu"
        isDanger={true}
      />

      {showUserProfileModal && currentUser && (
        <UserProfileModal
          currentUser={currentUser}
          role={role}
          onClose={() => setShowUserProfileModal(false)}
          onUpdateProfile={app.updateCurrentUserProfile}
          onChangePassword={app.changeCurrentUserPassword}
        />
      )}
    </div>
  );
}
