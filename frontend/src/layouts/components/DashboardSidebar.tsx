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
    // Sidebar điều hướng: bản tĩnh hiển thị trên Desktop (>=1024px); trên Mobile hiển thị qua Portal trong DashboardLayout
    <aside
      data-open={isOpen ? "true" : "false"}
      className={`${
        isOpen ? "flex h-full shadow-2xl" : "hidden"
      } lg:flex lg:static lg:shadow-none w-[264px] shrink-0 bg-white border-r border-[var(--color-bone)] flex-col`}
      aria-label="Thanh điều hướng quản trị"
    >
      {/* Brand Header */}
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-[var(--color-bone)]">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-[var(--radius-control)] bg-[var(--color-amber)] text-white flex items-center justify-center">
            <Icon name="tent" size={19} />
          </div>
          <div>
            <h1 className="font-[family-name:var(--font-display)] font-extrabold text-base text-[var(--color-bark)] leading-none tracking-tight">
              {brandTitle}
            </h1>
            <span className="text-[0.68rem] font-medium text-[var(--color-sage)] mt-0.5 block">
              {brandSubtitle}
            </span>
          </div>
        </div>

        {/* Mobile close button */}
        <button
          onClick={onClose}
          className="lg:hidden w-8 h-8 rounded-[var(--radius-control)] flex items-center justify-center text-[var(--color-sage)] hover:text-[var(--color-bark)] hover:bg-[var(--color-parchment)]"
          aria-label="Đóng thanh điều hướng"
        >
          <Icon name="close" size={18} />
        </button>
      </div>

      {/* Navigation Links */}
      <div className="flex-1 overflow-y-auto p-3 space-y-1">
        {navItems.map((item) => {
          const isActive = item.key === activeKey;
          return (
            <button
              key={item.key}
              data-tab={item.key}
              onClick={() => onSelect(item.key)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-[var(--radius-control)] text-xs font-semibold transition-colors cursor-pointer ${
                isActive
                  ? "bg-[var(--color-forest)] text-white"
                  : "text-[var(--color-bark)] hover:bg-[var(--color-parchment)]"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Icon name={item.icon} size={17} className="shrink-0" />
                <span className="whitespace-nowrap truncate">{item.label}</span>
              </div>
              {item.badge !== undefined && item.badge !== 0 && (
                <span
                  className={`font-mono-num text-[0.65rem] px-1.5 py-0.5 rounded-[var(--radius-tag)] font-bold ${
                    isActive
                      ? "bg-[var(--color-amber)] text-white"
                      : "bg-[var(--color-parchment)] text-[var(--color-bark)] border border-[var(--color-bone)]"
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
