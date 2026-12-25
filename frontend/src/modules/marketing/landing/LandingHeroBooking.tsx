import { useNavigate } from "react-router";
import type { AppState } from "../../../context/AppContext";
import { LANDING_BOOKING_HOURS } from "./landingData";
import { addDaysToDateStr, getTodayDateStr, normalizeRentalSchedule } from "../../orders/customerUtils";

interface LandingHeroBookingProps {
  app: AppState;
  hasValidPeriod: boolean;
}

const MARQUEE_ITEMS = [
  "Tính tiền theo block 24 giờ",
  "Vệ sinh & sấy khử khuẩn 100%",
  "Hoàn cọc minh bạch tại kho",
  "Kiểm đếm trực tiếp cùng nhân viên",
  "Combo sẵn cho nhóm 2 – 8 người",
  "Mở cửa 08:00 – 20:00 mỗi ngày",
];

/**
 * Phần Hero trang chủ phong cách Retro Camp Pop (Topo Designs × CHUMS)
 * kèm dải chữ chạy Marquee, hiệu ứng vào cảnh stagger và thanh chọn lịch thuê block 24h.
 */
export function LandingHeroBooking({ app, hasValidPeriod }: LandingHeroBookingProps) {
  const navigate = useNavigate();
  const todayStr = getTodayDateStr();
  const minReturnDate = addDaysToDateStr(app.pickupDate && app.pickupDate >= todayStr ? app.pickupDate : todayStr, 1);

  const readyProductCount = app.products.filter((p) => p.status === "active" && app.getAvailable(p.id) > 0).length;

  const applyQuickSchedule = (offsetDays: number, durationDays: number) => {
    const start = addDaysToDateStr(todayStr, offsetDays);
    const end = addDaysToDateStr(start, durationDays);
    app.setPickupDate(start);
    app.setReturnDate(end);
  };

  return (
    <>
      <section className="lp-hero">
      <div className="lp-hero-inner">
        {/* Khối tiêu đề biên tập 2 cột bất đối xứng */}
        <div className="lp-hero-top">
          <div className="rc-anim-up">
            <span className="inline-flex items-center px-3.5 py-1.5 mb-4 rounded-full bg-[var(--camp-sun)] border-2 border-[var(--camp-pine)] text-[var(--camp-pine-dark)] font-[family-name:var(--font-display)] text-xs font-extrabold shadow-[0_2px_0_var(--camp-pine)] glow-badge">
              Mở cửa 08:00 – 20:00 · {readyProductCount} mẫu sẵn kho
            </span>
            <h1 className="lp-hero-title">
              Sẵn sàng cho chuyến đi, đồ cắm trại để GearGo lo.
            </h1>
          </div>
          <div className="lp-hero-aside rc-anim-up rc-delay-1">
            <p className="lp-hero-desc">
              Thuê lều, túi ngủ, bếp và bộ đồ dã ngoại được kiểm định vệ sinh trước mỗi chuyến đi. Tính tiền theo block 24 giờ, hoàn cọc minh bạch tại cửa hàng.
            </p>
            <div className="lp-hero-cta-row">
              <button type="button" onClick={() => navigate("/products")} className="lp-hero-btn-primary">
                Khám phá thiết bị
              </button>
              <button type="button" onClick={() => navigate("/combos")} className="lp-hero-btn-secondary">
                Xem Combo gợi ý
              </button>
            </div>
          </div>
        </div>

        {/* Ảnh chủ đề rừng thông tràn khung ngang */}
        <div className="lp-hero-frame rc-anim-scale rc-delay-2">
          <img
            src="/images/categories/combo.jpg"
            alt="Khu trại giữa rừng thông cùng lều và bộ đồ dã ngoại GearGo"
            className="lp-hero-photo-img"
          />
        </div>
        <div className="lp-hero-caption-bar">
          <span>Kho Quận 3, TP. HCM — kiểm đếm trực tiếp cùng nhân viên khi nhận và trả</span>
          <span className="font-mono-num">Mở cửa 08:00 – 20:00 mỗi ngày</span>
        </div>

        {/* Thanh chọn lịch thuê nổi bật (Signature Moment 1) */}
        <div className="lp-booking-strip rc-anim-up rc-delay-3">
          <div className="lp-booking-grid">
            <div className="lp-booking-cell">
              <label className="lp-booking-label">Nhận thiết bị</label>
              <div className="lp-booking-input-row">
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
                  aria-label="Giờ nhận thiết bị"
                >
                  {LANDING_BOOKING_HOURS.map((h) => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="lp-booking-cell">
              <label className="lp-booking-label">Trả thiết bị</label>
              <div className="lp-booking-input-row">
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
                  aria-label="Giờ trả thiết bị"
                >
                  {LANDING_BOOKING_HOURS.map((h) => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="lp-booking-cell">
              <span className="lp-booking-label">Thời lượng &amp; khả dụng</span>
              <div className={`lp-booking-summary font-mono-num${hasValidPeriod ? " is-valid" : ""}`}>
                {hasValidPeriod
                  ? `${app.getDays()} ngày · ${readyProductCount} mẫu sẵn kho`
                  : app.pickupDate && app.returnDate ? "Khoảng thuê không hợp lệ" : "Chưa chọn lịch"}
              </div>
            </div>

            <div className="lp-booking-cell lp-booking-cell--cta">
              <button type="button" onClick={() => navigate("/products")} className="lp-booking-submit">
                Kiểm tra khả dụng
              </button>
            </div>
          </div>

          <div className="lp-booking-presets" aria-label="Chọn nhanh thời lượng thuê">
            <span className="lp-booking-preset-label">Chọn nhanh:</span>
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
      </div>
      </section>

      {/* Dải chữ chạy Marquee Retro Camp full-bleed ngoài section padding */}
      <div className="rc-marquee" aria-hidden="true">
        <div className="rc-marquee-track">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
            <span key={idx} className="rc-marquee-item">
              <span className="rc-marquee-dot" />
              {item}
            </span>
          ))}
        </div>
      </div>
    </>
  );
}
