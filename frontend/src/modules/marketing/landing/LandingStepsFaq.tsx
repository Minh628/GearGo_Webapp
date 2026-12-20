import Icon from "../../../components/Icon";
import { LANDING_FAQS, LANDING_POLICIES, LANDING_STEPS } from "./landingData";

/**
 * Khối Quy trình thuê 4 bước, Quy chuẩn kiểm định và Câu hỏi thường gặp (FAQ) — Snow Peak Editorial.
 */
export function LandingStepsFaq() {
  return (
    <>
      {/* How it works — dải đá vôi phân cột hairline */}
      <section className="lp-steps-section">
        <div className="lp-container">
          <div className="lp-section-header lp-section-header--steps">
            <div>
              <h2 className="lp-section-title">Quy trình thuê 4 bước</h2>
              <p className="lp-section-lead">
                Đặt lịch rõ ràng trên web, nhận đồ trực tiếp tại kho Quận 3 và quyết toán tiền cọc minh bạch sau chuyến đi.
              </p>
            </div>
          </div>

          <div className="lp-steps-grid">
            {LANDING_STEPS.map((s) => (
              <div key={s.num} className="lp-step-card">
                <div className="lp-step-num font-mono-num">{s.num}</div>
                <div className="lp-step-title">{s.title}</div>
                <div className="lp-step-desc">{s.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Policy highlight — sổ tiêu chuẩn kiểm định */}
      <section className="lp-policy-section">
        <div className="lp-section-header">
          <div>
            <h2 className="lp-section-title">Quy chuẩn vận hành tại kho</h2>
            <p className="lp-section-lead">
              Mọi thiết bị ra vào kho đều có biên bản đối chiếu phụ kiện đi kèm và nhật ký bảo dưỡng.
            </p>
          </div>
        </div>
        <div className="lp-policy-grid">
          {LANDING_POLICIES.map((p) => (
            <div key={p.title} className="lp-policy-card">
              <span className="lp-policy-icon">
                <Icon name={p.icon} size={18} />
              </span>
              <div>
                <div className="lp-policy-title">{p.title}</div>
                <div className="lp-policy-desc">{p.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="lp-faq-section">
        <div className="lp-section-header">
          <div>
            <h2 className="lp-faq-title">Câu hỏi thường gặp</h2>
            <p className="lp-faq-sub">Những điều khách hàng thường cần làm rõ trước khi đặt đồ.</p>
          </div>
        </div>
        <div className="lp-faq-list">
          {LANDING_FAQS.map((f, i) => (
            <details key={i} className="lp-faq-item">
              <summary className="lp-faq-summary">{f.q}</summary>
              <div className="lp-faq-answer">{f.a}</div>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
