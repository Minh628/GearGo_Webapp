import { useNavigate } from "react-router";
import type { AppState } from "../../../context/AppContext";
import Icon from "../../../components/Icon";
import { LANDING_BOOKING_HOURS } from "./landingData";
import { addDaysToDateStr, getTodayDateStr, normalizeRentalSchedule } from "../../orders/customerUtils";

interface LandingHeroBookingProps {
  app: AppState;
  hasValidPeriod: boolean;
}

/**
 * Phần Hero trang chủ và thanh chọn lịch thuê nổi (Floating Booking Bar).
 */
export function LandingHeroBooking({ app, hasValidPeriod }: LandingHeroBookingProps) {
  const navigate = useNavigate();
  const todayStr = getTodayDateStr();
  const minReturnDate = addDaysToDateStr(app.pickupDate && app.pickupDate >= todayStr ? app.pickupDate : todayStr, 1);

  // Tính số mẫu đang sẵn sàng cho khoảng ngày đã chọn để hiển thị trực tiếp trên thanh lịch nổi (SM-1)
  const readyProductCount = app.products.filter((p) => p.status === "active" && app.getAvailable(p.id) > 0).length;

  const applyQuickSchedule = (offsetDays: number, durationDays: number) => {
    const start = addDaysToDateStr(todayStr, offsetDays);
    const end = addDaysToDateStr(start, durationDays);
    app.setPickupDate(start);
    app.setReturnDate(end);
  };

  return (
    <>
      {/* Hero Section với hiệu ứng ánh sáng thiên nhiên và độ sâu */}
      <section className="lp-hero">
        {/* Lớp nền chấm sáng trang trí */}
        <div className="lp-hero-pattern" />

        <div className="hero-grid max-w-7xl mx-auto px-6 pt-16 pb-20 relative z-10">
          <div>
            <div className="lp-hero-badge">
              <span className="lp-hero-badge-dot" />
              Dịch vụ thuê trang thiết bị dã ngoại cao cấp
            </div>
            <h1 className="lp-hero-title">
              Sẵn sàng cho chuyến đi.<br />
              <span className="lp-hero-title-accent">
                Đồ cắm trại để <span className="lp-nowrap">GearGo lo.</span>
              </span>
            </h1>
            <p className="lp-hero-desc">
              Thuê thiết bị chính hãng, bảo dưỡng nghiêm ngặt theo tiêu chuẩn an toàn. Nhận đồ nhanh chóng tại cửa hàng và hoàn cọc minh bạch sau chuyến đi.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <button onClick={() => navigate("/products")} className="lp-hero-btn-primary">
                Khám phá đồ thuê →
              </button>
              <button onClick={() => navigate("/combos")} className="lp-hero-btn-secondary">
                <span className="icon-label"><Icon name="sparkles" size={18} /> Xem Combo</span>
              </button>
            </div>
          </div>

          <div className="hero-photo lp-hero-photo">
            <img
              src="https://images.unsplash.com/photo-1631740694409-580a251e4ab8?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&q=85&w=1080"
              alt="Lều cắm trại cao cấp giữa thiên nhiên"
              className="lp-hero-photo-img"
            />
            <div className="lp-hero-photo-overlay" />

            {/* Thẻ nổi chứng thực kiểm định */}
            <div className="lp-hero-cert">
              <div className="flex items-center gap-2 lp-hero-cert-title">
                <span className="glow-badge" /> Vệ sinh & Khử khuẩn 100%
              </div>
              <div className="lp-hero-cert-desc">
                Kiểm định chất lượng cùng nhân viên trước khi giao nhận tận tay bạn.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Floating Booking Bar — Signature Moment 1: Field Dispatch Dock */}
      <div className="lp-booking-wrap">
        <div className="lp-booking-card">
          <div className="lp-booking-head-col">
            <div className="icon-label lp-booking-heading">
              <Icon name="calendar" size={18} /> Lịch thuê dự kiến
            </div>
            <div className="lp-booking-presets" aria-label="Chọn nhanh thời lượng thuê">
              <button
                type="button"
                onClick={() => applyQuickSchedule(2, 2)}
                className="lp-booking-preset-chip"
              >
                Cuối tuần 2N1Đ
              </button>
              <button
                type="button"
                onClick={() => applyQuickSchedule(3, 3)}
                className="lp-booking-preset-chip"
              >
                Chuyến 3 ngày
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap lp-booking-fields">
            {/* Ngày & Giờ nhận */}
            <div className="lp-booking-field">
              <label className="lp-booking-label">Nhận thiết bị</label>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  min={todayStr}
                  value={app.pickupDate}
                  onChange={(e) => {
                    const next = normalizeRentalSchedule(e.target.value, app.returnDate, "pickup");
                    app.setPickupDate(next.pickupDate);
                    if (next.returnDate !== app.returnDate) app.setReturnDate(next.returnDate);
                  }}
                  className="lp-booking-date"
                />
                <select
                  value={app.pickupHour}
                  onChange={(e) => app.setPickupHour(e.target.value)}
                  className="lp-booking-hour"
                >
                  {LANDING_BOOKING_HOURS.map((h) => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
              </div>
            </div>

            <span className="lp-booking-arrow">→</span>

            {/* Ngày & Giờ trả */}
            <div className="lp-booking-field">
              <label className="lp-booking-label">Trả thiết bị</label>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  min={minReturnDate}
                  value={app.returnDate}
                  onChange={(e) => {
                    const next = normalizeRentalSchedule(app.pickupDate, e.target.value, "return");
                    if (next.pickupDate !== app.pickupDate) app.setPickupDate(next.pickupDate);
                    app.setReturnDate(next.returnDate);
                  }}
                  className="lp-booking-date"
                />
                <select
                  value={app.returnHour}
                  onChange={(e) => app.setReturnHour(e.target.value)}
                  className="lp-booking-hour"
                >
                  {LANDING_BOOKING_HOURS.map((h) => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Huy hiệu thời gian tính theo block 24h + số mẫu khả dụng thật */}
            <div className={`lp-booking-period-pill font-mono-num${hasValidPeriod ? " is-valid" : ""}`}>
              {hasValidPeriod
                ? `✓ ${app.getDays()} ngày · ${readyProductCount} mẫu sẵn kho`
                : app.pickupDate && app.returnDate ? "Khoảng thuê không hợp lệ" : "Chọn ngày & giờ"}
            </div>
          </div>

          <button onClick={() => navigate("/products")} className="lp-booking-submit">
            Kiểm tra khả dụng →
          </button>
        </div>
      </div>
    </>
  );
}
