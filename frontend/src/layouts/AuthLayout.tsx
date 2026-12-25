import React from "react";
import { Link, Outlet, useLocation } from "react-router";

export interface AuthLayoutProps {
  children?: React.ReactNode;
}

/**
 * Khung xác thực chia 2 cột Retro Camp Pop:
 * - Cổng khách (/login, /register, /forgot-password): cột xanh thông rực rỡ + thẻ ảnh bo tròn + badge vàng mù tạt.
 * - Cổng nhân viên (/staff/login): cột xanh sông đậm với điểm nhấn vàng & cam tách biệt rõ ngữ cảnh nội bộ.
 */
export default function AuthLayout({ children }: AuthLayoutProps) {
  const location = useLocation();
  const isStaffAuth = location.pathname.startsWith("/staff");

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-paper)] text-[var(--ink-primary)] font-[family-name:var(--font-body)]">
      {/* Top Header — nền kem ấm, đồng nhất PublicHeader */}
      <header className="h-[68px] border-b-2 border-[var(--line-hair)] bg-[rgba(251,248,241,0.94)] backdrop-blur-md px-6 flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 text-left no-underline"
        >
          <span className="inline-flex items-center gap-1" aria-hidden="true">
            <span className="w-3 h-3 rounded-full bg-[var(--camp-flame)]" />
            <span className="w-3 h-3 rounded-full bg-[var(--camp-sun)]" />
            <span className="w-3 h-3 rounded-full bg-[var(--camp-pine)]" />
          </span>
          <span className="font-[family-name:var(--font-display)] text-[var(--camp-pine-dark)] text-[22px] font-extrabold leading-none tracking-[-0.03em]">
            GearGo
          </span>
          <span className="hidden sm:inline-block text-xs font-medium text-[var(--ink-secondary)] border-l border-[var(--line-strong)] pl-2.5">
            {isStaffAuth ? "Cổng vận hành nội bộ" : "Thuê đồ dã ngoại"}
          </span>
        </Link>

        <Link
          to="/"
          className="inline-flex items-center h-9 px-4 text-[13px] font-bold font-[family-name:var(--font-display)] text-[var(--camp-pine)] bg-white rounded-[var(--radius-control)] border-2 border-[var(--camp-pine)] shadow-[0_2px_0_var(--camp-pine)] hover:-translate-y-0.5 hover:bg-[var(--camp-sun-soft)] transition-all no-underline"
        >
          Về trang chủ
        </Link>
      </header>

      {/* Main Split Workspace */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-[1.05fr_1fr]">
        {/* Cột thị giác bên trái trên Desktop */}
        {isStaffAuth ? (
          <aside className="hidden lg:flex flex-col justify-between bg-[var(--camp-river)] text-white p-12 xl:p-16 border-r-4 border-[var(--camp-sun)] relative overflow-hidden">
            <div className="pointer-events-none absolute -top-20 -right-20 w-72 h-72 rounded-full bg-[var(--camp-sun)]/15" aria-hidden="true" />
            <div className="relative font-mono-num text-xs font-semibold text-[var(--camp-sun)] tracking-wider uppercase rc-anim-up">
              GearGo Operations · Kho Quận 3, TP. HCM
            </div>
            <div className="relative max-w-md rc-anim-up rc-delay-1">
              <span className="inline-flex items-center px-3 py-1 mb-5 rounded-full bg-[var(--camp-flame)] text-white font-[family-name:var(--font-display)] text-xs font-bold shadow-[0_2px_0_#9E3B00]">
                Sổ vận hành nội bộ
              </span>
              <h2 className="font-[family-name:var(--font-display)] text-[38px] leading-[1.12] font-extrabold text-white mb-5">
                Quản lý kho và quyết toán thực địa rõ từng món.
              </h2>
              <p className="text-[15px] leading-relaxed text-white/85 mb-10">
                Không gian tác nghiệp dành cho nhân viên kho và quản trị viên: phân công cá thể thiết bị, lập biên bản giao nhận và đối soát tiền cọc.
              </p>
              <div className="border-t border-white/20 pt-6 space-y-3 text-[13.5px] text-white/90">
                <div className="flex items-center justify-between py-1.5 border-b border-white/15">
                  <span>Chuẩn bị &amp; bàn giao</span>
                  <span className="font-mono-num text-xs text-[var(--camp-sun)]">Theo mã cá thể</span>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-white/15">
                  <span>Nhận trả &amp; phụ phí</span>
                  <span className="font-mono-num text-xs text-[var(--camp-sun)]">Đối soát minh bạch</span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span>Phân quyền nội bộ</span>
                  <span className="font-mono-num text-xs text-[var(--camp-sun)]">Nhật ký kiểm toán</span>
                </div>
              </div>
            </div>
            <div className="relative text-xs text-white/65">
              128 Nguyễn Đình Chiểu, Quận 3 · Mở cửa 08:00 – 20:00
            </div>
          </aside>
        ) : (
          <aside className="hidden lg:flex flex-col justify-between bg-[var(--camp-pine)] text-white p-10 xl:p-14 border-r-4 border-[var(--camp-sun)] relative overflow-hidden">
            <div className="pointer-events-none absolute -bottom-24 -left-20 w-80 h-80 rounded-full bg-[var(--camp-flame)]/22" aria-hidden="true" />
            <div className="pointer-events-none absolute top-12 right-12 w-24 h-24 rounded-full bg-[var(--camp-sun)]/20 rc-float" aria-hidden="true" />
            <div className="relative flex-1 flex flex-col justify-center rc-anim-up">
              <div className="w-full aspect-[4/3] overflow-hidden rounded-[20px] bg-[var(--camp-pine-dark)] border-[3px] border-[var(--camp-sun)] shadow-[0_8px_0_rgba(20,59,33,0.45)] mb-7">
                <img
                  src="/images/categories/combo.jpg"
                  alt="Khu trại giữa rừng thông cùng thiết bị dã ngoại GearGo"
                  className="w-full h-full object-cover object-center hover:scale-105 transition-transform duration-700"
                />
              </div>
              <span className="inline-flex w-fit items-center px-3 py-1 mb-3 rounded-full bg-[var(--camp-sun)] text-[var(--camp-pine-dark)] font-[family-name:var(--font-display)] text-xs font-extrabold glow-badge">
                Sẵn sàng đi trốn cuối tuần
              </span>
              <h2 className="font-[family-name:var(--font-display)] text-[32px] leading-[1.18] font-extrabold text-white mb-2.5 max-w-[22ch]">
                Xách balo lên, đồ cắm trại để GearGo lo.
              </h2>
              <p className="text-[14.5px] leading-relaxed text-white/85 max-w-[46ch]">
                Quản lý lịch thuê theo block 24 giờ, theo dõi trạng thái giữ chỗ và đối soát tiền cọc hoàn lại 100% trong cùng một tài khoản.
              </p>
            </div>
            <div className="relative pt-6 border-t border-white/20 flex items-center justify-between text-xs text-white/75">
              <span>Kho Quận 3, TP. Hồ Chí Minh</span>
              <span className="font-mono-num text-[var(--camp-sun)] font-semibold">Hotline 0901 234 567</span>
            </div>
          </aside>
        )}

        {/* Cột biểu mẫu bên phải */}
        <div className="flex items-center justify-center px-5 py-10 sm:px-10 bg-[var(--bg-paper)] rc-anim-scale rc-delay-1">
          <div className="w-full max-w-[440px]">
            {children ?? <Outlet />}
          </div>
        </div>
      </main>

      {/* Bottom Footer */}
      <footer className="border-t-2 border-[var(--line-hair)] bg-[var(--bg-stone)] text-center text-xs text-[var(--ink-secondary)] py-3.5 px-4">
        © 2026 GearGo Outdoor Equipment · 128 Nguyễn Đình Chiểu, Quận 3, TP. HCM
      </footer>
    </div>
  );
}
