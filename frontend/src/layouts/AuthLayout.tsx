import React from "react";
import { Link, Outlet } from "react-router";
import Icon from "../components/Icon";

export interface AuthLayoutProps {
  children?: React.ReactNode;
}

export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="min-h-screen flex flex-col justify-between bg-[var(--color-bark)] text-white p-4 sm:p-6 font-[family-name:var(--font-body)]">
      {/* Top Header */}
      <div className="max-w-6xl w-full mx-auto flex items-center justify-between py-2 border-b border-white/10">
        <Link
          to="/"
          className="flex items-center gap-2.5 text-left no-underline"
        >
          <div className="w-9 h-9 rounded-lg bg-[var(--color-amber)] text-white flex items-center justify-center">
            <Icon name="tent" size={20} />
          </div>
          <div>
            <div className="font-[family-name:var(--font-display)] text-white text-xl font-extrabold leading-none">
              GearGo
            </div>
            <div className="text-[0.65rem] text-[#C8D6CE] font-medium mt-0.5">
              Alpine Field Rental
            </div>
          </div>
        </Link>

        <Link
          to="/"
          className="flex items-center gap-1.5 text-xs font-semibold text-[#D6E0DA] hover:text-white px-3 py-1.5 rounded-lg bg-white/6 hover:bg-white/12 border border-white/12 transition-colors no-underline"
        >
          <span>← Về trang chủ</span>
        </Link>
      </div>

      {/* Main Form Center Slot */}
      <main className="flex-1 flex items-center justify-center py-8">
        <div className="w-full max-w-md">
          {children ?? <Outlet />}
        </div>
      </main>

      {/* Bottom Footer */}
      <div className="text-center text-xs text-gray-400 py-3">
        © 2026 GearGo Outdoor Rental. Nền tảng thuê đồ dã ngoại uy tín hàng đầu.
      </div>
    </div>
  );
}
