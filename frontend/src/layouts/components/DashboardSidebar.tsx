import Icon, { type IconName } from "../../components/Icon";

export interface NavItem {
  key: string;
  label: string;
  icon: IconName;
  badge?: number | string;
}

export interface DashboardSidebarProps {
  isOpen: boolean;
  navItems: NavItem[];
  activeKey: string;
  onSelect: (key: string) => void;
  onClose: () => void;
  brandTitle?: string;
  brandSubtitle?: string;
}

export default function DashboardSidebar({
  isOpen,
  navItems,
  activeKey,
  onSelect,
  onClose,
  brandTitle = "GearGo",
  brandSubtitle = "Quản trị hệ thống"
}: DashboardSidebarProps) {
  return (
    // Sidebar Snow Peak Operations: nền giấy trắng, đường kẻ mảnh, tab đang chọn mực đen phẳng
    <aside
      data-open={isOpen ? "true" : "false"}
      className={`${
        isOpen ? "flex h-full" : "hidden"
      } lg:flex lg:static w-[256px] shrink-0 bg-[var(--bg-paper)] border-r border-[var(--line-hair)] flex-col`}
      aria-label="Thanh điều hướng quản trị"
    >
      {/* Brand Header */}
      <div className="flex items-center justify-between px-5 h-[68px] border-b border-[var(--line-hair)]">
        <div className="min-w-0">
          <h1 className="font-[family-name:var(--font-display)] font-medium text-[20px] text-[var(--ink-primary)] leading-none tracking-[-0.02em]">
            {brandTitle}
          </h1>
          <span className="text-[11.5px] font-normal text-[var(--ink-muted)] mt-1 block truncate">
            {brandSubtitle}
          </span>
        </div>

        {/* Mobile close button */}
        <button
          onClick={onClose}
          className="lg:hidden w-8 h-8 rounded-[var(--radius-control)] border border-[var(--line-hair)] flex items-center justify-center text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-stone)] cursor-pointer"
          aria-label="Đóng thanh điều hướng"
        >
          <Icon name="close" size={16} />
        </button>
      </div>

      {/* Navigation Links */}
      <div className="flex-1 overflow-y-auto p-3 space-y-0.5">
        {navItems.map((item) => {
          const isActive = item.key === activeKey;
          return (
            <button
              key={item.key}
              data-tab={item.key}
              onClick={() => onSelect(item.key)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-[var(--radius-control)] text-[13px] font-medium transition-colors cursor-pointer ${
                isActive
                  ? "bg-[var(--bg-ink)] text-white"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-stone)]"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Icon name={item.icon} size={15} className="shrink-0" />
                <span className="whitespace-nowrap truncate">{item.label}</span>
              </div>
              {item.badge !== undefined && item.badge !== 0 && (
                <span
                  className={`font-mono-num text-[11px] px-1.5 py-0.5 rounded-[var(--radius-tag)] font-medium ${
                    isActive
                      ? "bg-white/18 text-white"
                      : "bg-[var(--bg-stone)] text-[var(--ink-primary)] border border-[var(--line-hair)]"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </aside>
  );
}
