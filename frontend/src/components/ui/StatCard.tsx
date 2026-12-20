import Icon, { type IconName } from "../Icon";

export interface StatCardProps {
  label: string;
  value: string | number;
  sub?: string;
  icon: IconName;
  color?: string;
  bg?: string;
  trend?: { value: string; isPositive: boolean };
  onClick?: () => void;
}

export default function StatCard({
  label,
  value,
  sub,
  icon,
  color = "var(--color-forest)",
  bg = "white",
  trend,
  onClick
}: StatCardProps) {
  return (
    <div
      onClick={onClick}
      className={`p-5 rounded-[var(--radius-panel)] border border-[var(--line-hair)] transition-colors duration-150 ${
        onClick ? "cursor-pointer hover:border-[var(--ink-primary)]" : ""
      }`}
      style={{ background: bg }}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-xs font-medium text-[var(--ink-secondary)]">{label}</span>
        <div
          className="w-8 h-8 rounded-[var(--radius-control)] flex items-center justify-center shrink-0 border border-[var(--line-hair)]"
          style={{ color, background: "var(--bg-stone)" }}
        >
          <Icon name={icon} size={16} />
        </div>
      </div>
      <div className="text-2xl font-semibold font-mono-num tracking-tight" style={{ color }}>
        {value}
      </div>
      <div className="flex items-center justify-between mt-2 text-xs text-[var(--ink-muted)]">
        {sub && <span>{sub}</span>}
        {trend && (
          <span className={`font-mono-num font-medium ${trend.isPositive ? "text-[var(--status-ok)]" : "text-[var(--status-out)]"}`}>
            {trend.isPositive ? "↑" : "↓"} {trend.value}
          </span>
        )}
      </div>
    </div>
  );
}
