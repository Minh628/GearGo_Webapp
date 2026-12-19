# GearGo Design System — Alpine Fieldcraft (DESIGN.md)

Hệ thống thiết kế chuẩn hóa cho nền tảng thuê thiết bị cắm trại & dã ngoại GearGo theo hướng **Alpine Fieldcraft** (Editorial Outdoor × Technical Spec-Sheet, lấy cảm hứng từ Snow Peak và REI Rentals).

## 1. Brand Identity & Atmosphere
- **Phong cách chủ đạo:** Alpine Fieldcraft — chính xác, sắc gọn như phiếu thông số dã ngoại, ấm áp nhờ ảnh thực địa và ánh cam tín hiệu tiết chế.
- **Anti-AI-Slop Rules:**
  - Tránh nền kem vàng đại trà (`#F8F6F0`) và cam terracotta thiếu tương phản (`#E07A43`).
  - Tránh bọc mọi nội dung bằng card bo tròn giống nhau đổ bóng mờ; ưu tiên đường viền kỹ thuật `1px solid var(--color-bone)` và phân cấp radius rõ ràng (`12px` khối lớn / `8px` input & nút / `4px` tag kỹ thuật).
  - Tránh eyebrow ALL-CAPS trang trí vô nghĩa và hiệu ứng fade-up lặp từng section.

## 2. Typography
- **Display / Heading:** `Bricolage Grotesque`, sans-serif (nét outdoor editorial có cá tính, dấu tiếng Việt tròn rõ).
- **Body / Interface:** `Be Vietnam Pro`, sans-serif (tối ưu tuyệt đối cho tiếng Việt ở mọi cỡ chữ).
- **Mono / Price & Equipment Code:** `JetBrains Mono`, monospace kèm `font-variant-numeric: tabular-nums` cho giá thuê, tiền cọc, số lượng tồn kho và mã thiết bị.

## 3. Color Tokens (WCAG 2.2 AA ≥ 4.5:1)
- **Canvas / Chalk Stone (`--color-cream`):** `#F5F4F0`
- **Surface / Crisp Paper (`--color-surface`):** `#FFFFFF`
- **Surface Muted / Limestone (`--color-parchment`):** `#ECEAE3`
- **Border / Granite Hairline (`--color-bone`):** `#DCD9CF`
- **Ink / Deep Pine Black (`--color-charcoal`):** `#121E18` (AAA >14:1 trên nền sáng)
- **Primary / Deep Alpine Forest (`--color-forest`):** `#143326` (AAA >13.5:1 với chữ trắng)
- **Secondary / Pine Moss (`--color-moss`):** `#24533F`
- **Accent / Signal Ember (`--color-amber`):** `#BE4A17` (Hover `#9F3C11` — đạt contrast **5.03:1** với chữ trắng, đạt chuẩn WCAG 2.2 AA).

## 4. Signature Moments
1. **Floating Date & Availability Dock:** Thanh chọn lịch thuê nổi (Hero + bộ lọc `/products` + thanh tóm tắt dính đáy mobile) đồng bộ ngày thuê, block 24h và tồn kho khả dụng thật.
2. **Combo / Kit Builder trực quan:** Hiển thị quy mô nhóm & tải cốp (`packScale`), checklist hạng mục sẵn kho thật và bảng tổng hợp thuê/cọc dạng spec-sheet `tabular-nums`.
