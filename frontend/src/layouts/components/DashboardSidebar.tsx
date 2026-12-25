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
    // Sidebar Retro Camp Pop: nền xanh thông đậm, viền phải vàng nắng, tab chọn vàng mù tạt nổi bật
    <aside
      data-open={isOpen ? "true" : "false"}
      className={`${
        isOpen ? "flex h-full" : "hidden"
      } lg:flex lg:static w-[256px] shrink-0 bg-[var(--camp-pine-dark)] border-r-[3px] border-[var(--camp-sun)] flex-col text-white`}
      aria-label="Thanh điều hướng quản trị"
    >
      {/* Brand Header */}
      <div className="flex items-center justify-between px-5 h-[68px] border-b border-white/15">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 shrink-0" aria-hidden="true">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--camp-flame)]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--camp-sun)]" />
            </span>
            <h1 className="font-[family-name:var(--font-display)] font-extrabold text-[21px] text-white leading-none tracking-[-0.02em]">
              {brandTitle}
            </h1>
          </div>
          <span className="text-[11.5px] font-medium text-white/70 mt-1 block truncate">
            {brandSubtitle}
          </span>
        </div>

        {/* Mobile close button */}
        <button
          onClick={onClose}
          className="lg:hidden w-8 h-8 rounded-[var(--radius-control)] border border-white/25 flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
          aria-label="Đóng thanh điều hướng"
        >
          <Icon name="close" size={16} />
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
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-[var(--radius-control)] text-[13px] font-semibold transition-all cursor-pointer ${
                isActive
                  ? "bg-[var(--camp-sun)] text-[var(--camp-pine-dark)] shadow-[0_2px_0_rgba(0,0,0,0.22)] font-bold"
                  : "text-white/80 hover:text-white hover:bg-white/12 hover:translate-x-0.5"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Icon name={item.icon} size={15} className="shrink-0" />
                <span className="whitespace-nowrap truncate">{item.label}</span>
              </div>
              {item.badge !== undefined && item.badge !== 0 && (
                <span
                  className={`font-mono-num text-[11px] px-2 py-0.5 rounded-[var(--radius-tag)] font-bold ${
                    isActive
                      ? "bg-[var(--camp-flame)] text-white"
                      : "bg-white/15 text-[var(--camp-sun)]"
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
