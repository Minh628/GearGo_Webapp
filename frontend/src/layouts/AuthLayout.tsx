import React from "react";
import { Link, Outlet, useLocation } from "react-router";

export interface AuthLayoutProps {
  children?: React.ReactNode;
}

/**
 * Khung xác thực chia 2 cột kiến trúc (Snow Peak Editorial):
 * - Cổng khách (/login, /register, /forgot-password): ảnh rừng thông tĩnh lặng + biểu mẫu nền giấy trắng.
 * - Cổng nhân viên (/staff/login): cột vận hành mực đen tương phản cao tách biệt rõ ngữ cảnh nội bộ.
 */
export default function AuthLayout({ children }: AuthLayoutProps) {
  const location = useLocation();
  const isStaffAuth = location.pathname.startsWith("/staff");

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-paper)] text-[var(--ink-primary)] font-[family-name:var(--font-body)]">
      {/* Top Header — đồng nhất với PublicHeader giấy trắng hairline */}
      <header className="h-[68px] border-b border-[var(--line-hair)] bg-[var(--bg-paper)] px-6 flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-baseline gap-2.5 text-left no-underline"
        >
          <span className="font-[family-name:var(--font-display)] text-[var(--ink-primary)] text-[22px] font-medium leading-none tracking-[-0.02em]">
            GearGo
          </span>
          <span className="hidden sm:inline-block text-xs text-[var(--ink-muted)] border-l border-[var(--line-hair)] pl-2.5">
            {isStaffAuth ? "Cổng vận hành nội bộ" : "Thuê đồ dã ngoại"}
          </span>
        </Link>

        <Link
          to="/"
          className="inline-flex items-center h-9 px-3.5 text-[13px] font-medium text-[var(--ink-primary)] rounded-[var(--radius-control)] border border-[var(--line-strong)] hover:border-[var(--ink-primary)] hover:bg-[var(--bg-stone)] transition-colors no-underline"
        >
          Về trang chủ
        </Link>
      </header>

      {/* Main Split Workspace */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-[1.05fr_1fr]">
        {/* Cột thị giác bên trái trên Desktop */}
        {isStaffAuth ? (
          <aside className="hidden lg:flex flex-col justify-between bg-[var(--bg-ink)] text-[var(--ink-inverse)] p-12 xl:p-16 border-r border-[var(--line-hair)]">
            <div className="font-mono-num text-xs text-white/60">
              GEARGO OPERATIONS · KHO QUẬN 3, TP. HCM
            </div>
            <div className="max-w-md">
              <h2 className="font-[family-name:var(--font-display)] text-[36px] leading-[1.18] font-normal text-white mb-5">
                Sổ vận hành kho và quyết toán thực địa.
              </h2>
              <p className="text-[14.5px] leading-relaxed text-white/70 mb-10">
                Không gian tác nghiệp dành cho nhân viên kho và quản trị viên: phân công cá thể thiết bị, lập biên bản giao nhận và đối soát tiền cọc.
              </p>
              <div className="border-t border-white/15 pt-6 space-y-3 text-[13.5px] text-white/80">
                <div className="flex items-center justify-between py-1 border-b border-white/10">
                  <span>Chuẩn bị &amp; bàn giao</span>
                  <span className="font-mono-num text-xs text-white/55">Theo mã cá thể</span>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-white/10">
                  <span>Nhận trả &amp; phụ phí</span>
                  <span className="font-mono-num text-xs text-white/55">Đối soát minh bạch</span>
                </div>
                <div className="flex items-center justify-between py-1">
                  <span>Phân quyền nội bộ</span>
                  <span className="font-mono-num text-xs text-white/55">Nhật ký kiểm toán</span>
                </div>
              </div>
            </div>
            <div className="text-xs text-white/45">
              128 Nguyễn Đình Chiểu, Quận 3 · Mở cửa 08:00 – 20:00
            </div>
          </aside>
        ) : (
          <aside className="hidden lg:flex flex-col justify-between bg-[var(--bg-stone)] p-10 xl:p-14 border-r border-[var(--line-hair)]">
            <div className="flex-1 flex flex-col justify-center">
              <div className="w-full aspect-[4/3] overflow-hidden bg-[var(--bg-stone-deep)] border border-[var(--line-hair)] mb-6">
                <img
                  src="/images/categories/combo.jpg"
                  alt="Khu trại giữa rừng thông cùng thiết bị dã ngoại GearGo"
                  className="w-full h-full object-cover object-center"
                />
              </div>
              <h2 className="font-[family-name:var(--font-display)] text-[28px] leading-[1.24] font-normal text-[var(--ink-primary)] mb-2.5 max-w-[24ch]">
                Chuẩn bị gọn gàng cho mọi chuyến đi cuối tuần.
              </h2>
              <p className="text-[14px] leading-relaxed text-[var(--ink-secondary)] max-w-[46ch]">
                Quản lý lịch thuê theo block 24 giờ, theo dõi trạng thái giữ chỗ và đối soát tiền cọc hoàn lại 100% trong cùng một tài khoản.
              </p>
            </div>
            <div className="pt-6 border-t border-[var(--line-hair)] flex items-center justify-between text-xs text-[var(--ink-muted)]">
              <span>Kho Quận 3, TP. Hồ Chí Minh</span>
              <span className="font-mono-num">Hotline 0901 234 567</span>
            </div>
          </aside>
        )}

        {/* Cột biểu mẫu bên phải */}
        <div className="flex items-center justify-center px-5 py-10 sm:px-10 bg-[var(--bg-paper)]">
          <div className="w-full max-w-[440px]">
            {children ?? <Outlet />}
          </div>
        </div>
      </main>

      {/* Bottom Footer */}
      <footer className="border-t border-[var(--line-hair)] bg-[var(--bg-stone)] text-center text-xs text-[var(--ink-muted)] py-3.5 px-4">
        © 2026 GearGo Outdoor Equipment · 128 Nguyễn Đình Chiểu, Quận 3, TP. HCM
      </footer>
    </div>
  );
}
