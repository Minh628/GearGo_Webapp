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
    <header className="sticky top-0 z-40 bg-[rgba(22,53,40,0.94)] backdrop-blur-md border-b border-white/10 shadow-lg">
      {/* Thu gọn khoảng cách/padding trên < sm để khi đã đăng nhập vẫn vừa khung 390px */}
      <div className="max-w-7xl mx-auto px-3 sm:px-4 py-3 flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Brand Logo */}
        <div className="flex items-center gap-4 lg:gap-6 min-w-0">
          <Link
            to="/"
            className="flex items-center gap-2 sm:gap-2.5 p-0 text-left select-none min-w-0 no-underline"
            aria-label="Về trang chủ GearGo"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[var(--color-amber)] to-[#D46931] text-white flex items-center justify-center shadow-md shrink-0">
              <Icon name="tent" size={22} />
            </div>
            <div className="min-w-0">
              <div className="font-[family-name:var(--font-display)] text-white text-lg sm:text-xl font-extrabold leading-none tracking-tight whitespace-nowrap">
                GearGo
              </div>
              {/* Ẩn phụ đề trên màn hình < sm để tránh tràn ngang header mobile 390px khi đã đăng nhập */}
              <div className="hidden sm:block text-[0.62rem] sm:text-[0.65rem] text-[#D1DDD5] font-medium mt-0.5 whitespace-nowrap">
                Outdoor Rental & Gear
              </div>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1" aria-label="Điều hướng chính">
            {customerNavigation.map((item) => (
              <NavLink
                key={item.label}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `px-3 py-1.5 rounded-lg text-xs font-semibold transition-all no-underline ${
                    isActive
                      ? "bg-white/15 text-white"
                      : "text-[#C7D5CC] hover:text-white hover:bg-white/5"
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
              className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 flex items-center justify-center text-white transition-colors cursor-pointer"
              aria-label="Thông báo"
            >
              <Icon name="bell" size={17} />
              {unreadNotifsCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[0.62rem] font-bold flex items-center justify-center">
                  {unreadNotifsCount}
                </span>
              )}
            </button>

            {/* Notification Popover Dropdown — trên mobile (<640px) ghim fixed 12px hai bên để không bị tràn cạnh trái theo nút chuông */}
            {notifDropdownOpen && (
              <div
                id="notif-pop"
                className="fixed left-3 right-3 top-14 mt-2 sm:top-auto sm:left-auto sm:right-0 sm:absolute sm:w-96 bg-white rounded-2xl shadow-2xl border border-[var(--color-bone)] z-50 overflow-hidden animate-in fade-in duration-200"
              >
                <div className="p-3 bg-[var(--color-parchment)] border-b border-[var(--color-bone)] flex items-center justify-between">
                  <span className="text-xs font-bold text-[var(--color-bark)]">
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
                    className="text-[0.7rem] font-bold text-[var(--color-forest)] hover:underline cursor-pointer"
                  >
                    Đã đọc tất cả
                  </button>
                </div>

                {/* Filter Pills */}
                <div className="p-2 border-b border-[var(--color-bone)] flex flex-wrap gap-1 bg-gray-50/50">
                  {(["all", "unread", "order", "system"] as const).map((f) => (
                    <button
                      key={f}
                      onClick={() => setNotifFilter(f)}
                      className={`px-2 py-0.5 rounded text-[0.68rem] font-bold cursor-pointer ${
                        notifFilter === f ? "bg-[var(--color-forest)] text-white" : "text-gray-500 hover:bg-gray-100"
                      }`}
                    >
                      {f === "all" ? "Tất cả" : f === "unread" ? "Chưa đọc" : f === "order" ? "Đơn thuê" : "Hệ thống"}
                    </button>
                  ))}
                </div>

                {/* Notif Items */}
                <div className="max-h-80 overflow-y-auto divide-y divide-gray-100 p-1">
                  {filteredNotifs.length === 0 ? (
                    <div className="p-6 text-center text-xs text-gray-400">Không có thông báo nào</div>
                  ) : (
                    filteredNotifs.map((n) => (
                      <div key={n.id} className="p-2.5 hover:bg-gray-50 rounded-lg text-left transition-colors">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-bold text-gray-800">{n.title}</span>
                          {!n.isRead && (
                            <button
                              onClick={() => markNotificationRead(n.id)}
                              className="text-[0.65rem] font-bold text-blue-600 hover:underline cursor-pointer"
                            >
                              Đã đọc
                            </button>
                          )}
                        </div>
                        <p className="text-[0.75rem] text-gray-600 line-clamp-2">{n.message}</p>
                        {n.actionLink && (
                          <button
                            onClick={() => handleNotifAction(n)}
                            className="mt-1.5 text-[0.7rem] font-bold text-[var(--color-forest)] hover:underline flex items-center gap-1 cursor-pointer"
                          >
                            <span>{n.actionLink.label || "Xem chi tiết"}</span> →
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Cart Button */}
          {totalCartQty > 0 && (
            <button
              onClick={() => navigate("/cart")}
              aria-label="Giỏ thuê"
              className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-xl bg-gradient-to-r from-[var(--color-amber)] to-[#D46931] text-white font-bold text-xs shadow-md cursor-pointer hover:brightness-105 active:scale-95 transition-all whitespace-nowrap"
            >
              <Icon name="cart" size={16} />
              <span>{totalCartQty}</span>
            </button>
          )}

          {/* Nút quay lại cổng vận hành khi tài khoản nội bộ (Admin / Nhân viên) đang xem trang khách */}
          {currentUser && (currentUser.role === "admin" || currentUser.role === "staff") && (
            <button
              type="button"
              onClick={() => navigate("/staff")}
              className="flex items-center gap-1.5 text-xs font-bold text-[#11231B] px-2.5 sm:px-3 py-1.5 rounded-xl bg-amber-300 hover:bg-amber-200 border border-amber-400 shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Quay lại cổng vận hành nhân viên (/staff)"
            >
              <Icon name="grid" size={14} />
              <span className="hidden sm:inline">Về cổng vận hành</span>
              <span className="sm:hidden">Staff</span>
            </button>
          )}

          {/* User Profile or Auth Login */}
          {currentUser ? (
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              <button
                onClick={onOpenUserProfile}
                className="flex items-center gap-2 px-1.5 sm:px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white cursor-pointer transition-colors"
                title="Hồ sơ cá nhân & Đổi mật khẩu"
              >
                {currentUser.avatarUrl ? (
                  <img
                    src={resolveAssetUrl(currentUser.avatarUrl)}
                    alt={currentUser.name}
                    className="w-6 h-6 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <div className="w-6 h-6 rounded-full bg-[var(--color-amber)] text-white font-bold text-[0.7rem] flex items-center justify-center shrink-0">
                    {currentUser.name.charAt(0)}
                  </div>
                )}
                <span className="text-xs font-bold hidden md:inline max-w-[100px] truncate">
                  {currentUser.name}
                </span>
              </button>
              <button
                data-testid="public-logout-btn"
                onClick={() => setLogoutConfirmOpen(true)}
                className="text-[0.72rem] font-semibold text-rose-300 hover:text-rose-200 px-1.5 sm:px-2 py-1 rounded-lg hover:bg-rose-500/10 transition-colors cursor-pointer whitespace-nowrap"
                title="Đăng xuất"
              >
                Thoát
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => navigate("/login")}
                className="text-xs font-semibold text-white px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Đăng nhập
              </button>
              <button
                onClick={() => navigate("/register")}
                className="hidden sm:inline-block text-xs font-bold text-white px-3 py-1.5 rounded-xl bg-gradient-to-r from-[var(--color-amber)] to-[#D46931] shadow-xs cursor-pointer hover:brightness-105 whitespace-nowrap shrink-0"
              >
                Đăng ký
              </button>
            </div>
          )}

          {/* Chỉ hiển thị nút Reset dữ liệu mẫu khi chạy ở chế độ Demo */}
          {!app.realApi && (
            <button
              onClick={onOpenResetConfirm}
              className="hidden xl:flex items-center gap-1 text-[0.72rem] font-semibold text-rose-300 hover:text-rose-100 bg-rose-900/30 border border-rose-500/30 px-2 py-1 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
              title="Đặt lại dữ liệu demo"
            >
              <Icon name="refresh" size={13} />
              <span>Reset</span>
            </button>
          )}

          {/* Mobile Hamburger Toggle */}
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden w-8 h-8 sm:w-9 sm:h-9 rounded-xl border border-white/15 bg-white/5 flex items-center justify-center text-white cursor-pointer shrink-0"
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
