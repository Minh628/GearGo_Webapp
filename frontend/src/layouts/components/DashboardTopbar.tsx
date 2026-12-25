import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useApp } from "../../context/AppContext";
import Icon from "../../components/Icon";
import ConfirmModal from "../../components/ui/ConfirmModal";
import UserProfileModal from "../../components/UserProfileModal";
import { notificationApi } from "../../services/api";

export interface DashboardTopbarProps {
  title: string;
  subtitle: string;
  onToggleSidebar: () => void;
}

export default function DashboardTopbar({
  title,
  subtitle,
  onToggleSidebar
}: DashboardTopbarProps) {
  const navigate = useNavigate();
  const {
    currentUser,
    role,
    notifications,
    setNotifications,
    markNotificationRead,
    logout,
    updateCurrentUserProfile,
    changeCurrentUserPassword,
    realApi,
    unreadNotificationCount,
    setUnreadNotificationCount,
    refreshNotifications,
  } = useApp();
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const userMenuRef = useRef<HTMLDivElement | null>(null);

  // Đóng popover tài khoản khi bấm ra ngoài hoặc nhấn Escape
  useEffect(() => {
    if (!userMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setUserMenuOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [userMenuOpen]);

  const roleLabel = role === "admin" ? "Quản trị viên" : "Nhân viên";
  const visibleNotifs = realApi
    ? notifications
    : notifications.filter((n) => n.targetRole === "all" || n.targetRole === role);
  const unreadCount = realApi
    ? (unreadNotificationCount ?? visibleNotifs.filter((n) => !n.isRead).length)
    : visibleNotifs.filter((n) => !n.isRead).length;

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      setLogoutConfirmOpen(false);
      setUserMenuOpen(false);
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <>
      <header className="bg-[rgba(251,248,241,0.95)] backdrop-blur-md border-b-2 border-[var(--line-hair)] px-3 sm:px-6 h-[64px] sm:h-[68px] flex items-center justify-between gap-2 sm:gap-3 sticky top-0 z-30 max-w-full">
        {/* Title & Breadcrumb — ẩn phụ đề trên < sm để tiêu đề tab đọc trọn vẹn trên 375px */}
        <div className="min-w-0 flex-1">
          <div className="hidden sm:block text-[11.5px] font-semibold text-[var(--camp-flame)] truncate">
            {subtitle}
          </div>
          <h2 className="font-[family-name:var(--font-display)] font-extrabold text-[15px] sm:text-[20px] text-[var(--camp-pine-dark)] leading-tight truncate">
            {title}
          </h2>
        </div>

        {/* Topbar Right Actions */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {/* Badge tài khoản có thể bấm để xem thông tin & đăng xuất */}
          {currentUser && (
            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                data-testid="topbar-user-menu-btn"
                aria-haspopup="menu"
                aria-expanded={userMenuOpen}
                onClick={() => {
                  setUserMenuOpen((prev) => !prev);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 px-1.5 sm:px-2.5 h-8 sm:h-9 rounded-[var(--radius-control)] bg-[var(--bg-stone)] hover:border-[var(--ink-primary)] border border-[var(--line-hair)] transition-colors cursor-pointer"
                title="Thông tin tài khoản & Đăng xuất"
              >
                <div className="w-6 h-6 rounded-[var(--radius-tag)] bg-[var(--bg-ink)] text-white text-[11px] font-medium flex items-center justify-center shrink-0">
                  {currentUser.name.charAt(0)}
                </div>
                <div className="text-left hidden sm:block max-w-[130px] lg:max-w-[160px] min-w-0">
                  <div className="text-xs font-medium text-[var(--ink-primary)] leading-none truncate">
                    {currentUser.name}
                  </div>
                  <div className="text-[10.5px] text-[var(--ink-muted)] mt-0.5 truncate">
                    {roleLabel}
                  </div>
                </div>
                <Icon name="chevron-down" size={14} className="text-[var(--ink-muted)] hidden sm:block shrink-0" />
              </button>

              {userMenuOpen && (
                <div
                  role="menu"
                  data-testid="topbar-user-popover"
                  className="absolute right-0 mt-2 w-72 bg-white rounded-[var(--radius-panel)] border border-[var(--line-ink)] z-50 overflow-hidden"
                >
                  <div className="p-3.5 bg-[var(--bg-stone)] border-b border-[var(--line-hair)]">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-[var(--radius-control)] bg-[var(--bg-ink)] text-white text-sm font-medium flex items-center justify-center shrink-0">
                        {currentUser.name.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[var(--ink-primary)] truncate">
                          {currentUser.name}
                        </div>
                        <div className="text-xs text-[var(--ink-secondary)] truncate">
                          {currentUser.email || `@${currentUser.username}`}
                        </div>
                      </div>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between text-xs text-[var(--ink-secondary)] pt-2 border-t border-[var(--line-hair)]">
                      <span>Vai trò: <strong className="text-[var(--ink-primary)] font-medium">{roleLabel}</strong></span>
                      {currentUser.phone && <span className="font-mono-num">{currentUser.phone}</span>}
                    </div>
                  </div>

                  <div className="p-1.5 flex flex-col gap-0.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setUserMenuOpen(false);
                        setProfileOpen(true);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-[var(--radius-control)] text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-stone)] transition-colors cursor-pointer text-left"
                    >
                      <Icon name="user" size={14} />
                      <span>Hồ sơ &amp; Đổi mật khẩu</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      data-testid="popover-logout-btn"
                      onClick={() => {
                        setUserMenuOpen(false);
                        setLogoutConfirmOpen(true);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-[var(--radius-control)] text-xs font-medium text-[var(--status-out)] hover:bg-[var(--status-out-bg)] transition-colors cursor-pointer text-left"
                    >
                      <Icon name="logout" size={14} />
                      <span>Đăng xuất</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Notification Bell & Dropdown */}
          <div className="relative">
            <button
              onClick={() => {
                const next = !notifOpen;
                setNotifOpen(next);
                setUserMenuOpen(false);
                if (next && realApi && currentUser) {
                  void refreshNotifications?.();
                }
              }}
              className="relative w-9 h-9 rounded-[var(--radius-control)] border border-[var(--line-hair)] bg-[var(--bg-stone)] hover:border-[var(--ink-primary)] flex items-center justify-center text-[var(--ink-primary)] transition-colors cursor-pointer"
              aria-label="Thông báo hệ thống"
            >
              <Icon name="bell" size={16} />
              {unreadCount > 0 && (
                <span className="font-mono-num absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-[var(--radius-tag)] bg-[var(--accent-cobalt)] text-white text-[10px] font-medium flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-[var(--radius-panel)] border border-[var(--line-ink)] z-50 overflow-hidden">
                <div className="p-3 bg-[var(--bg-stone)] border-b border-[var(--line-hair)] flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--ink-primary)]">
                    Thông báo ({visibleNotifs.length})
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
                        setUnreadNotificationCount?.(0);
                        if (realApi && currentUser) {
                          void notificationApi.danhDauTatCaDaDoc().catch(() => {});
                        }
                      }}
                      className="text-xs font-medium text-[var(--accent-cobalt)] hover:underline cursor-pointer"
                    >
                      Đã đọc tất cả
                    </button>
                    {role === "admin" && (
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          const notifBtn = document.querySelector('[data-tab="notifications"]');
                          if (notifBtn) (notifBtn as HTMLElement).click();
                        }}
                        className="text-xs font-medium text-[var(--ink-secondary)] hover:underline cursor-pointer"
                      >
                        Quản lý
                      </button>
                    )}
                  </div>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-[var(--line-hair)] p-1">
                  {visibleNotifs.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[var(--ink-muted)]">Chưa có thông báo nào</div>
                  ) : (
                    visibleNotifs.slice(0, 15).map((n) => (
                      <div key={n.id} className="p-2.5 hover:bg-[var(--bg-stone)] text-left">
                        <div className="flex items-center justify-between gap-2 mb-0.5">
                          <span className="text-xs font-semibold text-[var(--ink-primary)]">{n.title}</span>
                          {!n.isRead && (
                            <button
                              type="button"
                              onClick={() => markNotificationRead(n.id)}
                              className="text-[11px] font-medium text-[var(--accent-cobalt)] hover:underline shrink-0 cursor-pointer"
                            >
                              Đã đọc
                            </button>
                          )}
                        </div>
                        <p className="text-xs text-[var(--ink-secondary)]">{n.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Back to Customer Button — giữ đúng nhãn "Trang khách" khớp regex /Trang khách/i của Playwright */}
          <button
            type="button"
            onClick={() => navigate("/")}
            className="text-[11.5px] sm:text-xs font-medium px-2 sm:px-3 h-8 sm:h-9 rounded-[var(--radius-control)] border border-[var(--line-strong)] bg-white hover:border-[var(--ink-primary)] hover:bg-[var(--bg-stone)] text-[var(--ink-primary)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title="Xem giao diện người thuê (có thể quay lại cổng vận hành bất cứ lúc nào)"
          >
            Trang khách
          </button>

          {/* Nút Đăng xuất trực tiếp trên Topbar */}
          {currentUser && (
            <button
              type="button"
              data-testid="topbar-logout-btn"
              onClick={() => setLogoutConfirmOpen(true)}
              className="flex items-center gap-1.5 text-xs font-medium px-2 sm:px-3 h-8 sm:h-9 rounded-[var(--radius-control)] border border-[#EBCACA] bg-[var(--status-out-bg)] hover:border-[var(--status-out)] text-[var(--status-out)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Đăng xuất khỏi phiên làm việc"
            >
              <Icon name="logout" size={14} />
              <span className="hidden md:inline">Đăng xuất</span>
            </button>
          )}

          {/* Mobile Sidebar Toggle Button */}
          <button
            type="button"
            onClick={onToggleSidebar}
            className="lg:hidden w-8 h-8 sm:w-9 sm:h-9 rounded-[var(--radius-control)] border border-[var(--line-strong)] bg-white flex items-center justify-center text-[var(--ink-primary)] cursor-pointer shrink-0"
            aria-label="Mở menu quản trị"
          >
            <Icon name="menu" size={17} />
          </button>
        </div>
      </header>

      {/* Modal hồ sơ & đổi mật khẩu khi bấm từ popover tài khoản */}
      {profileOpen && currentUser && (
        <UserProfileModal
          currentUser={currentUser}
          role={role}
          onClose={() => setProfileOpen(false)}
          onUpdateProfile={updateCurrentUserProfile}
          onChangePassword={changeCurrentUserPassword}
        />
      )}

      {/* Modal xác nhận đăng xuất */}
      <ConfirmModal
        isOpen={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        onConfirm={() => void handleConfirmLogout()}
        title="Xác nhận đăng xuất"
        message={
          currentUser
            ? `Bạn có chắc muốn đăng xuất khỏi tài khoản ${currentUser.name} (${roleLabel}${currentUser.email ? ` — ${currentUser.email}` : ""})?`
            : "Bạn có chắc muốn đăng xuất khỏi phiên làm việc hiện tại?"
        }
        confirmText="Đăng xuất"
        cancelText="Ở lại"
        isDanger
        isLoading={loggingOut}
      />
    </>
  );
}
