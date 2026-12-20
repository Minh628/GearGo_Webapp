import { Link } from "react-router";

export default function PublicFooter() {
  return (
    <footer className="site-footer bg-[var(--bg-stone)] text-[var(--ink-primary)] pt-14 pb-9 border-t border-[var(--line-hair)] mt-auto">
      <div className="max-w-[1280px] mx-auto px-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr] gap-10 pb-10 border-b border-[var(--line-hair)] text-sm">
        {/* Brand Info */}
        <div>
          <div className="font-[family-name:var(--font-display)] text-2xl font-medium text-[var(--ink-primary)] mb-3">
            GearGo
          </div>
          <p className="text-[var(--ink-secondary)] text-sm leading-relaxed max-w-sm">
            Kho thiết bị dã ngoại và cắm trại chuẩn thực địa tại TP. Hồ Chí Minh. Mọi món đồ được kiểm tra dây khóa, vệ sinh khô và sấy khử khuẩn trước mỗi chuyến đi.
          </p>
        </div>

        {/* Store Info */}
        <div>
          <h4 className="font-semibold text-[var(--ink-primary)] text-[13px] mb-3.5">
            Kho nhận &amp; trả đồ
          </h4>
          <p className="text-[var(--ink-secondary)] text-sm leading-relaxed">
            128 Nguyễn Đình Chiểu, Quận 3, TP. Hồ Chí Minh<br />
            Mở cửa: 08:00 – 20:00 mỗi ngày<br />
            Hotline: 0901 234 567
          </p>
        </div>

        {/* Explore Links */}
        <div>
          <h4 className="font-semibold text-[var(--ink-primary)] text-[13px] mb-3.5">
            Danh mục
          </h4>
          <ul className="space-y-2 text-sm text-[var(--ink-secondary)]">
            <li>
              <Link to="/products" className="hover:text-[var(--accent-cobalt)] transition-colors">
                Danh mục thiết bị thuê
              </Link>
            </li>
            <li>
              <Link to="/combos" className="hover:text-[var(--accent-cobalt)] transition-colors">
                Bộ đồ gợi ý theo chuyến
              </Link>
            </li>
            <li>
              <Link to="/orders" className="hover:text-[var(--accent-cobalt)] transition-colors">
                Tra cứu &amp; theo dõi đơn thuê
              </Link>
            </li>
          </ul>
        </div>

        {/* Policy Links */}
        <div>
          <h4 className="font-semibold text-[var(--ink-primary)] text-[13px] mb-3.5">
            Chính sách
          </h4>
          <ul className="space-y-2 text-sm text-[var(--ink-secondary)]">
            <li>
              <Link to="/" className="hover:text-[var(--accent-cobalt)] transition-colors">
                Cách tính tiền theo block 24h
              </Link>
            </li>
            <li>
              <Link to="/" className="hover:text-[var(--accent-cobalt)] transition-colors">
                Tiền cọc &amp; hoàn cọc 100%
              </Link>
            </li>
            <li>
              <Link to="/" className="hover:text-[var(--accent-cobalt)] transition-colors">
                Quy định hủy đơn &amp; bồi thường
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="max-w-[1280px] mx-auto px-6 pt-6 flex items-center justify-between text-[13px] text-[var(--ink-muted)] flex-wrap gap-3">
        <div>GearGo Outdoor Equipment · 128 Nguyễn Đình Chiểu, Q.3, TP. HCM</div>
        <div>© 2026 GearGo. Giữ trọn tiêu chuẩn thực địa.</div>
      </div>
    </footer>
  );
}
