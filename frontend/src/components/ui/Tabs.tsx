import type { IconName } from "../Icon";
import Icon from "../Icon";

export interface TabItem<T extends string = string> {
  key: T;
  label: string;
  icon?: IconName;
  badge?: number | string;
}

export interface TabsProps<T extends string = string> {
  tabs: TabItem<T>[];
  activeTab: T;
  onChange: (tab: T) => void;
  variant?: "pills" | "underline";
}

export default function Tabs<T extends string = string>({
  tabs,
  activeTab,
  onChange,
  variant = "pills"
}: TabsProps<T>) {
  if (variant === "underline") {
    return (
      <div className="flex items-center gap-2 border-b border-[var(--line-hair)] overflow-x-auto no-scrollbar">
        {tabs.map((tab) => {
          const isActive = tab.key === activeTab;
          return (
            <button
              key={tab.key}
              onClick={() => onChange(tab.key)}
              className={`flex items-center gap-2 py-3 px-4 font-medium text-sm border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? "border-[var(--ink-primary)] text-[var(--ink-primary)]"
                  : "border-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:border-[var(--line-strong)]"
              }`}
            >
              {tab.icon && <Icon name={tab.icon} size={15} />}
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span className="font-mono-num text-[0.68rem] px-1.5 py-0.5 rounded-[var(--radius-tag)] bg-[var(--bg-stone)] text-[var(--ink-secondary)] font-medium">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1 p-1 bg-[var(--bg-stone)] rounded-[var(--radius-control)] border border-[var(--line-hair)] overflow-x-auto no-scrollbar">
      {tabs.map((tab) => {
        const isActive = tab.key === activeTab;
        return (
          <button
            key={tab.key}
            onClick={() => onChange(tab.key)}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-[var(--radius-control)] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              isActive
                ? "bg-[var(--bg-ink)] text-white"
                : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-white"
            }`}
          >
            {tab.icon && <Icon name={tab.icon} size={14} />}
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                className={`font-mono-num text-[0.65rem] px-1.5 py-0.2 rounded-[var(--radius-tag)] font-medium ${
                  isActive ? "bg-white/20 text-white" : "bg-[var(--bg-stone-deep)] text-[var(--ink-primary)]"
                }`}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
