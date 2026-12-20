# GearGo Design System — Snow Peak Editorial (DESIGN.md)

Hệ thống thiết kế chuẩn hóa cho nền tảng thuê thiết bị cắm trại & dã ngoại GearGo theo hướng **Snow Peak Editorial** (Japanese Outdoor Craft × Architectural Spec-Sheet), triển khai đồng bộ toàn bộ 71 màn hình (Khách hàng, Chatbot, Auth 2 cột, Staff Ops và Admin Dashboard).

## 1. Brand Identity & Atmosphere
- **Phong cách chủ đạo:** Snow Peak Editorial — bề mặt giấy trắng tinh gọn, đường kẻ hairline `1px`, độ tương phản mực đen rõ ràng và xanh Cobalt tiết chế, tôn tối đa ảnh thực địa và thông số kỹ thuật thiết bị.
- **Anti-AI-Slop Rules:**
  - Loại bỏ hoàn toàn nền kem vàng, xanh rêu trang trí, màu cam đại trà, bóng mờ đồng loạt, chấm phát sáng, biểu tượng `sparkles` và mũi tên `→` trang trí.
  - Dùng đường bo kiến trúc `2px` (`--radius-panel`, `--radius-control`, `--radius-tag`) và ranh giới `1px solid var(--line-hair)` thay cho card bo tròn mềm lặp lại.
  - Ánh xạ tập trung vào bảng token trong `frontend/src/styles/tokens.css` kết hợp tầng chuẩn hóa bề mặt `frontend/src/styles/editorial-overrides.css` để bảo toàn Zero-Behavior-Change cho toàn bộ selector kiểm thử.

## 2. Typography
- **Display / Heading (`--font-display`):** `Lora`, Georgia, serif (`font-weight: 500`, `letter-spacing: -0.018em` — sắc thái biên tập tinh tế, hỗ trợ dấu tiếng Việt rõ nét).
- **Body / Interface (`--font-body`):** `Be Vietnam Pro`, sans-serif (tối ưu đọc dài và bảng dữ liệu vận hành tiếng Việt ở mọi cỡ chữ).
- **Mono / Price & Equipment Code (`--font-mono`):** `IBM Plex Mono`, monospace kèm lớp `.font-mono-num` (`font-variant-numeric: tabular-nums`) cho giá thuê, tiền cọc, số lượng tồn kho và mã thiết bị.

## 3. Color Tokens (WCAG 2.2 AA ≥ 4.5:1)
- **Paper / Surface (`--bg-paper`, `--color-cream`, `--color-surface`):** `#FFFFFF`
- **Limestone Muted (`--bg-stone`, `--color-parchment`):** `#F6F6F3` (`--bg-stone-deep`: `#ECECE6`)
- **Hairline Border (`--line-hair`, `--color-bone`):** `#E4E4DE` (`--line-strong`: `#C8C8C0`)
- **Primary Ink (`--ink-primary`, `--color-charcoal`):** `#141414` (`--bg-ink` / `--color-forest`: `#111111`, hover `#292927`)
- **Secondary / Muted Ink (`--ink-secondary` / `--ink-muted`):** `#575753` / `#6C6C67`
- **Accent / Alpine Cobalt (`--accent-cobalt`, `--color-amber`, `--color-info`):** `#1D4E78` (hover `#143959`, soft `#EEF4F9`)
- **Semantic Status:** Success `#1D5C3F` (bg `#EFF7F2`), Warning `#8A5308` (bg `#FBF5EB`), Danger `#9B2C2C` (bg `#FCF1F1`).

## 4. Layout & Signature Moments
1. **Auth 2 cột kiến trúc (`AuthLayout.tsx`):** Tự tách biệt cổng Khách hàng (ảnh thực địa rừng thông) và cổng Nhân viên `/staff/*` (bảng vận hành mực đen `#111111`).
2. **Floating Date & Availability Dock:** Thanh chọn lịch thuê đồng bộ ngày nhận/trả, block 24h và tồn kho khả dụng thật (Hero, `/products` và thanh tóm tắt dính đáy mobile).
3. **Combo / Kit Builder trực quan:** Hiển thị quy mô nhóm & tải cốp (`packScale`), trạng thái sẵn kho hạng mục mẫu và bảng tổng hợp thuê/cọc dạng spec-sheet `tabular-nums`.
4. **Staff Ops & Admin Hairline Workspace:** Thẻ KPI giấy trắng hairline `1px`, bảng dữ liệu sắc nét và Desktop/Mobile sidebar Portal tách biệt không nhân đôi ở `375px`.
