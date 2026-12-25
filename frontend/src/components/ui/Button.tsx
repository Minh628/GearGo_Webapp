import React from "react";

export type ButtonVariant = "primary" | "secondary" | "danger" | "ghost" | "outline";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  iconLeft?: React.ReactNode;
  iconRight?: React.ReactNode;
}

export default function Button({
  children,
  variant = "primary",
  size = "md",
  isLoading = false,
  iconLeft,
  iconRight,
  className = "",
  disabled,
  ...props
}: ButtonProps) {
  // Base classes — Retro Camp Pop: chữ display đậm, bo góc mềm, bấm đàn hồi
  const baseStyles =
    "inline-flex items-center justify-center font-[family-name:var(--font-display)] font-bold rounded-[var(--radius-control)] transition-all duration-150 active:translate-y-[2px] cursor-pointer disabled:opacity-48 disabled:cursor-not-allowed select-none";

  // Size classes
  const sizeStyles = {
    sm: "px-3.5 py-1.5 text-xs gap-1.5",
    md: "px-4 py-2 text-sm gap-2",
    lg: "px-5 py-2.5 text-base gap-2.5",
  }[size];

  // Variant classes — xanh thông đậm, vàng nhấn, đỏ nổi bật có đổ bóng cứng retro
  const variantStyles = {
    primary:
      "bg-[var(--camp-pine)] text-white border-2 border-[var(--camp-pine-dark)] shadow-[0_3px_0_var(--camp-pine-dark)] hover:-translate-y-0.5 hover:bg-[#24663B]",
    secondary:
      "bg-[var(--camp-sun-soft)] text-[var(--camp-pine-dark)] border-2 border-[var(--camp-pine)] shadow-[0_2px_0_var(--camp-pine)] hover:-translate-y-0.5 hover:bg-[var(--camp-sun)]",
    danger:
      "bg-[var(--status-out)] text-white border-2 border-[#7F1D1D] shadow-[0_3px_0_#7F1D1D] hover:-translate-y-0.5 hover:bg-[#991B1B]",
    ghost:
      "bg-transparent text-[var(--camp-pine)] hover:bg-[var(--camp-sun-soft)] hover:text-[var(--camp-flame)]",
    outline:
      "border-2 border-[var(--camp-pine)] bg-white text-[var(--camp-pine)] shadow-[0_2px_0_rgba(30,86,49,0.22)] hover:-translate-y-0.5 hover:bg-[var(--camp-sun-soft)]",
  }[variant];

  return (
    <button
      className={`${baseStyles} ${sizeStyles} ${variantStyles} ${className}`}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin mr-1" />
      ) : (
        iconLeft
      )}
      {children}
      {!isLoading && iconRight}
    </button>
  );
}
