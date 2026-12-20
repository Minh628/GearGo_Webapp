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
  // Base classes — phẳng, bo góc kiến trúc sắc gọn (Snow Peak Editorial)
  const baseStyles = "inline-flex items-center justify-center font-medium rounded-[var(--radius-control)] transition-colors duration-150 cursor-pointer disabled:opacity-48 disabled:cursor-not-allowed select-none";

  // Size classes
  const sizeStyles = {
    sm: "px-3 py-1.5 text-xs gap-1.5",
    md: "px-4 py-2 text-sm gap-2",
    lg: "px-5 py-2.5 text-base gap-2.5",
  }[size];

  // Variant classes — loại bỏ gradient cam và shadow giả
  const variantStyles = {
    primary: "bg-[var(--bg-ink)] text-white border border-[var(--bg-ink)] hover:bg-[var(--bg-ink-hover)]",
    secondary: "bg-[var(--bg-stone)] text-[var(--ink-primary)] border border-[var(--line-hair)] hover:bg-[var(--bg-stone-deep)]",
    danger: "bg-[var(--status-out)] text-white border border-[var(--status-out)] hover:bg-[#7F2323]",
    ghost: "bg-transparent text-[var(--ink-primary)] hover:bg-[var(--bg-stone)]",
    outline: "border border-[var(--line-strong)] bg-white text-[var(--ink-primary)] hover:border-[var(--ink-primary)] hover:bg-[var(--bg-stone)]",
  }[variant];

  return (
    <button
      className={`${baseStyles} ${sizeStyles} ${variantStyles} ${className}`}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin mr-1" />
      ) : iconLeft}
      {children}
      {!isLoading && iconRight}
    </button>
  );
}
