import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router";
import { useApp } from "../../context/AppContext";
import Icon from "../../components/Icon";
import ConfirmModal from "../../components/ui/ConfirmModal";
import { notificationApi } from "../../services/api";
import type { AppNotification } from "../../types";
import { resolveAssetUrl } from "../../utils";

const LEGACY_PAGE_TARGET_TO_PATH: Record<string, string> = {
  landing: "/",
  products: "/products",
  combos: "/combos",
  cart: "/cart",
  checkout: "/checkout",
  "order-confirmed": "/order-confirmed",
  "my-orders": "/orders",
  profile: "/profile",
  workspace: "/staff",
};

export interface PublicHeaderProps {
  onOpenMobileMenu: () => void;
  onOpenUserProfile: () => void;
  onOpenResetConfirm: () => void;
}

export default function PublicHeader({
  onOpenMobileMenu,
  onOpenUserProfile,
  onOpenResetConfirm
}: PublicHeaderProps) {
  const app = useApp();
  const navigate = useNavigate();
  const {
    role,
    cart,
    currentUser,
    notifications,
    markNotificationRead,
    setNotifications,
    logout
  } = app;

  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);
  const [notifFilter, setNotifFilter] = useState<"all" | "unread" | "order" | "system">("all");
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const customerNavigation = [
    { label: "Thuê đồ", to: "/products", end: false },
    { label: "Cách thuê", to: "/", end: true },
    { label: "Combo", to: "/combos", end: false },
    { label: "Đơn thuê", to: "/orders", end: false },
    { label: "Tài khoản", to: "/profile", end: false },
  ];

  const totalCartQty = cart.reduce((sum, item) => sum + item.qty, 0);

  const userNotifs = app.realApi
    ? notifications
    : notifications.filter((n) => n.targetRole === "all" || n.targetRole === role);
  const unreadNotifsCount = app.realApi
    ? (app.unreadNotificationCount ?? userNotifs.filter((n) => !n.isRead).length)
    : userNotifs.filter((n) => !n.isRead).length;

  const filteredNotifs = userNotifs.filter((n) => {
    if (notifFilter === "unread") return !n.isRead;
    if (notifFilter === "order") return n.category === "order" || n.category === "rental" || n.category === "finance";
    if (notifFilter === "system") return n.category === "system" || n.category === "promo" || !n.category;
    return true;
  });

  const handleNotifAction = (n: AppNotification) => {
    markNotificationRead(n.id);
    setNotifDropdownOpen(false);
    if (!n.actionLink) return;
    if (n.actionLink.type === "order") {
      if (n.actionLink.targetId) {
        // Lưu mã đơn mục tiêu để MyOrdersView tự mở đúng panel chi tiết khi điều hướng tới
        sessionStorage.setItem("geargo_open_order_id", n.actionLink.targetId);
        window.dispatchEvent(new CustomEvent("geargo:open-order", { detail: { orderId: n.actionLink.targetId } }));
      }
      navigate("/orders");
    } else if (n.actionLink.type === "reviews") {
      sessionStorage.setItem("geargo_profile_section", "reviews");
      navigate("/profile");
    } else if (n.actionLink.type === "page") {
      const target = n.actionLink.targetId ?? "";
      const nextPath = target.startsWith("/") ? target : (LEGACY_PAGE_TARGET_TO_PATH[target] ?? "/products");
      navigate(nextPath);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-[rgba(251,248,241,0.94)] backdrop-blur-md border-b-2 border-[var(--line-hair)]">
      {/* Header Retro Camp Pop: kem ấm, logo 3 chấm màu biểu trưng, link active gạch cam lửa */}
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-[68px] flex items-center justify-between gap-2 sm:gap-4">
        {/* Left: Brand Wordmark + Desktop Nav */}
        <div className="flex items-center gap-6 lg:gap-9 min-w-0">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 p-0 text-left select-none min-w-0 no-underline group"
            aria-label="Về trang chủ GearGo"
          >
            <span className="inline-flex items-center gap-1 shrink-0 transition-transform duration-200 group-hover:scale-110" aria-hidden="true">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--camp-flame)]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--camp-sun)]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--camp-pine)]" />
            </span>
            <span className="font-[family-name:var(--font-display)] text-[var(--camp-pine-dark)] text-[22px] font-extrabold leading-none tracking-[-0.03em] whitespace-nowrap">
              GearGo
            </span>
            <span className="hidden sm:inline-block text-xs font-medium text-[var(--ink-secondary)] border-l border-[var(--line-strong)] pl-2.5 whitespace-nowrap">
              Thuê đồ dã ngoại
            </span>
          </Link>

          {/* Desktop Navigation — giữ nguyên aria-label và nhãn cho Playwright */}
          <nav className="hidden lg:flex items-center gap-6" aria-label="Điều hướng chính">
            {customerNavigation.map((item) => (
              <NavLink
                key={item.label}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `py-1.5 text-[14px] border-b-[2.5px] transition-colors no-underline whitespace-nowrap ${
                    isActive
                      ? "text-[var(--camp-pine-dark)] font-bold border-[var(--camp-flame)]"
                      : "text-[var(--ink-secondary)] font-medium border-transparent hover:text-[var(--camp-flame)]"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Right: Actions & User Menu */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* Notification Bell */}
          <div className="relative">
            <button
              onClick={() => {
                const next = !notifDropdownOpen;
                setNotifDropdownOpen(next);
                if (next && app.realApi && currentUser) {
                  void app.refreshNotifications?.();
                }
              }}
              className="relative w-9 h-9 rounded-[var(--radius-control)] border border-[var(--line-hair)] bg-[var(--bg-stone)] hover:border-[var(--ink-primary)] flex items-center justify-center text-[var(--ink-primary)] transition-colors cursor-pointer"
              aria-label="Thông báo"
            >
              <Icon name="bell" size={16} />
              {unreadNotifsCount > 0 && (
                <span className="font-mono-num absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-[var(--radius-tag)] bg-[var(--accent-cobalt)] text-white text-[0.62rem] font-medium flex items-center justify-center">
                  {unreadNotifsCount}
                </span>
              )}
            </button>

            {/* Notification Popover Dropdown — trên mobile (<640px) ghim fixed 12px hai bên để không tràn cạnh */}
            {notifDropdownOpen && (
              <div
                id="notif-pop"
                className="fixed left-3 right-3 top-16 sm:top-auto sm:left-auto sm:right-0 sm:absolute sm:mt-2 sm:w-96 bg-white rounded-[var(--radius-panel)] border border-[var(--line-ink)] z-50 overflow-hidden"
              >
                <div className="p-3 bg-[var(--bg-stone)] border-b border-[var(--line-hair)] flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--ink-primary)]">
                    Thông báo ({userNotifs.length})
                  </span>
                  <button
                    onClick={() => {
                      setNotifications(notifications.map((n) => ({ ...n, isRead: true })));
                      app.setUnreadNotificationCount?.(0);
                      if (app.realApi && currentUser) {
                        void notificationApi.danhDauTatCaDaDoc().catch(() => {});
                      }
                    }}
                    className="text-[0.72rem] font-medium text-[var(--accent-cobalt)] hover:underline cursor-pointer"
                  >
                    Đã đọc tất cả
                  </button>
                </div>

                {/* Filter Pills */}
                <div className="p-2 border-b border-[var(--line-hair)] flex flex-wrap gap-1 bg-white">
                  {(["all", "unread", "order", "system"] as const).map((f) => (
                    <button
                      key={f}
                      onClick={() => setNotifFilter(f)}
                      className={`px-2 py-0.5 rounded-[var(--radius-tag)] text-[0.7rem] font-medium cursor-pointer ${
                        notifFilter === f
                          ? "bg-[var(--bg-ink)] text-white"
                          : "text-[var(--ink-secondary)] hover:bg-[var(--bg-stone)]"
                      }`}
                    >
                      {f === "all" ? "Tất cả" : f === "unread" ? "Chưa đọc" : f === "order" ? "Đơn thuê" : "Hệ thống"}
                    </button>
                  ))}
                </div>

                {/* Notif Items */}
                <div className="max-h-80 overflow-y-auto divide-y divide-[var(--line-hair)] p-1">
                  {filteredNotifs.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[var(--ink-muted)]">Không có thông báo nào</div>
                  ) : (
                    filteredNotifs.map((n) => (
                      <div key={n.id} className="p-2.5 hover:bg-[var(--bg-stone)] text-left transition-colors">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-semibold text-[var(--ink-primary)]">{n.title}</span>
                          {!n.isRead && (
                            <button
                              onClick={() => markNotificationRead(n.id)}
                              className="text-[0.68rem] font-medium text-[var(--accent-cobalt)] hover:underline cursor-pointer"
                            >
                              Đã đọc
                            </button>
                          )}
                        </div>
                        <p className="text-[0.75rem] text-[var(--ink-secondary)] line-clamp-2">{n.message}</p>
                        {n.actionLink && (
                          <button
                            onClick={() => handleNotifAction(n)}
                            className="mt-1.5 text-[0.72rem] font-medium text-[var(--accent-cobalt)] hover:underline cursor-pointer"
                          >
                            {n.actionLink.label || "Xem chi tiết"}
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Cart Button — khớp nút giỏ viền mực mảnh của bản mẫu */}
          {totalCartQty > 0 && (
            <button
              onClick={() => navigate("/cart")}
              aria-label="Giỏ thuê"
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[var(--radius-control)] border border-[var(--line-ink)] bg-white text-[var(--ink-primary)] hover:bg-[var(--bg-ink)] hover:text-white text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <Icon name="cart" size={15} />
              <span className="font-mono-num">{totalCartQty}</span>
            </button>
          )}

          {/* Nút quay lại cổng vận hành khi tài khoản nội bộ đang xem trang khách */}
          {currentUser && (currentUser.role === "admin" || currentUser.role === "staff") && (
            <button
              type="button"
              onClick={() => navigate("/staff")}
              className="flex items-center gap-1.5 text-xs font-medium text-white px-3 h-9 rounded-[var(--radius-control)] bg-[var(--accent-cobalt)] hover:bg-[var(--accent-cobalt-hover)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Quay lại cổng vận hành nhân viên (/staff)"
            >
              <Icon name="grid" size={14} />
              <span className="hidden sm:inline">Về cổng vận hành</span>
              <span className="sm:hidden">Staff</span>
            </button>
          )}

          {/* User Profile or Auth Login */}
          {currentUser ? (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={onOpenUserProfile}
                className="flex items-center gap-2 h-9 px-2.5 rounded-[var(--radius-control)] bg-[var(--bg-stone)] hover:border-[var(--ink-primary)] border border-[var(--line-hair)] text-[var(--ink-primary)] cursor-pointer transition-colors"
                title="Hồ sơ cá nhân & Đổi mật khẩu"
              >
                {currentUser.avatarUrl ? (
                  <img
                    src={resolveAssetUrl(currentUser.avatarUrl)}
                    alt={currentUser.name}
                    className="w-5 h-5 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <div className="w-5 h-5 rounded-[var(--radius-tag)] bg-[var(--bg-ink)] text-white font-medium text-[0.68rem] flex items-center justify-center shrink-0">
                    {currentUser.name.charAt(0)}
                  </div>
                )}
                <span className="text-xs font-medium hidden md:inline max-w-[100px] truncate">
                  {currentUser.name}
                </span>
              </button>
              <button
                data-testid="public-logout-btn"
                onClick={() => setLogoutConfirmOpen(true)}
                className="text-xs font-medium text-[var(--status-out)] hover:bg-[var(--status-out-bg)] h-9 px-2.5 rounded-[var(--radius-control)] border border-transparent hover:border-[#EBCACA] transition-colors cursor-pointer whitespace-nowrap"
                title="Đăng xuất"
              >
                Thoát
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => navigate("/login")}
                className="text-[13px] font-medium text-[var(--ink-primary)] h-9 px-3.5 rounded-[var(--radius-control)] bg-white hover:bg-[var(--bg-stone)] border border-[var(--line-strong)] hover:border-[var(--ink-primary)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Đăng nhập
              </button>
              <button
                onClick={() => navigate("/register")}
                className="hidden sm:inline-flex items-center justify-center text-[13px] font-medium text-white h-9 px-3.5 rounded-[var(--radius-control)] bg-[var(--bg-ink)] hover:bg-[var(--bg-ink-hover)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Đăng ký
              </button>
            </div>
          )}

          {/* Mobile Hamburger Toggle (nút Reset demo đã đặt duy nhất trên DemoRoleBanner để tránh trùng lặp) */}
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden h-9 px-2.5 rounded-[var(--radius-control)] border border-[var(--line-strong)] bg-white flex items-center justify-center text-[var(--ink-primary)] cursor-pointer shrink-0"
            aria-label="Mở menu"
          >
            <Icon name="menu" size={18} />
          </button>
        </div>
      </div>

      <ConfirmModal
        isOpen={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        onConfirm={async () => {
          setLoggingOut(true);
          try {
            await logout();
            setLogoutConfirmOpen(false);
          } finally {
            setLoggingOut(false);
          }
        }}
        title="Xác nhận đăng xuất"
        message={
          currentUser
            ? `Bạn có chắc muốn đăng xuất khỏi tài khoản ${currentUser.name}${currentUser.email ? ` (${currentUser.email})` : ""}?`
            : "Bạn có chắc muốn đăng xuất khỏi tài khoản hiện tại?"
        }
        confirmText="Đăng xuất"
        cancelText="Ở lại"
        isDanger
        isLoading={loggingOut}
      />
    </header>
  );
}
