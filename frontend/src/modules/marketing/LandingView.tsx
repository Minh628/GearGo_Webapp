import { useEffect, useRef } from "react";
import { useApp } from "../../context/AppContext";
import { LandingHeroBooking } from "./landing/LandingHeroBooking";
import { LandingCategoriesFeatured } from "./landing/LandingCategoriesFeatured";
import { LandingStepsFaq } from "./landing/LandingStepsFaq";

/**
 * Trang chủ giới thiệu GearGo, chọn lịch thuê nhanh, danh mục, sản phẩm nổi bật và FAQ.
 * Gắn IntersectionObserver để kích hoạt hiệu ứng cuộn lộ diện (rc-reveal) mượt mà,
 * tự bỏ qua trên môi trường thiếu IntersectionObserver (jsdom / trình duyệt cũ).
 */
export default function LandingView() {
  const app = useApp();
  const hasValidPeriod = app.hasValidRentalPeriod();
  const pageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = pageRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return;

    // Bỏ qua section đầu (Hero) vì đã có animation vào cảnh ngay lập tức
    const sections = Array.from(root.querySelectorAll("section")).slice(1);
    sections.forEach((s) => s.classList.add("rc-reveal"));

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.1, rootMargin: "0px 0px -40px 0px" }
    );

    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={pageRef} className="lp-page">
      <LandingHeroBooking app={app} hasValidPeriod={hasValidPeriod} />
      <LandingCategoriesFeatured app={app} hasValidPeriod={hasValidPeriod} />
      <LandingStepsFaq />
    </div>
  );
}
