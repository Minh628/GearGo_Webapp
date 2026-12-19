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
      className={`p-5 rounded-[var(--radius-panel)] border border-[var(--color-bone)] transition-colors duration-150 ${
        onClick ? "cursor-pointer hover:border-[var(--color-border-subtle)] hover:shadow-xs" : ""
      }`}
      style={{ background: bg }}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-xs font-semibold text-[var(--color-sage)] tracking-wide">{label}</span>
        <div
          className="w-9 h-9 rounded-[var(--radius-control)] flex items-center justify-center shrink-0 border border-[var(--color-bone)]"
          style={{ color, background: "var(--color-parchment)" }}
        >
          <Icon name={icon} size={18} />
        </div>
      </div>
      <div className="text-2xl font-bold font-mono-num tracking-tight" style={{ color }}>
        {value}
      </div>
      <div className="flex items-center justify-between mt-2 text-xs text-[var(--color-sage)]">
        {sub && <span>{sub}</span>}
        {trend && (
          <span className={`font-mono-num font-semibold ${trend.isPositive ? "text-emerald-700" : "text-rose-700"}`}>
            {trend.isPositive ? "↑" : "↓"} {trend.value}
          </span>
        )}
      </div>
    </div>
  );
}
