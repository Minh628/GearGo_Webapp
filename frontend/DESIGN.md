# GearGo Design System — Retro Camp Pop (DESIGN.md)

Hệ thống thiết kế chuẩn hóa cho nền tảng thuê thiết bị cắm trại & dã ngoại GearGo theo hướng **Retro Camp Pop** (lấy cảm hứng từ `Topo Designs` × `CHUMS`: vui tươi, color-block thập niên 70–80, chuyển động đàn hồi CSS thuần), triển khai đồng bộ toàn bộ Auth, Khách hàng, Chatbot, Staff Ops và Admin Dashboard.

## 1. Brand Identity & Atmosphere
- **Phong cách chủ đạo:** Retro Camp Pop — nền kem ấm `#FBF8F1`, xanh thông `#1E5631`, cam lửa trại `#E85D04`, vàng mù tạt `#F4B400`, xanh sông `#1B4F72`.
- **Hình khối & Chiều sâu:** Bo góc mềm (`--radius-panel: 14px`, `--radius-control: 10px`, `--radius-tag: 999px`), đổ bóng cứng/mềm pha tông xanh thông/cam lửa.
- **Tập trung tầng CSS:** `tokens.css` + `animations.css` + `editorial-overrides.css` + `retro-sections.css` để giữ Zero-Behavior-Change cho toàn bộ selector kiểm thử.

## 2. Typography
- **Display / Heading (`--font-display`):** `Bricolage Grotesque` (weight 600–800, subset `vietnamese` chính thức trên Google Fonts).
- **Body / Interface (`--font-body`):** `Be Vietnam Pro`, sans-serif.
- **Mono / Price & Equipment Code (`--font-mono`):** `IBM Plex Mono`, monospace kèm `.font-mono-num` (`tabular-nums`).

## 3. Color Tokens (WCAG 2.2 AA ≥ 4.5:1)
- **Canvas (`--bg-paper`):** `#FBF8F1` · **Surface:** `#FFFFFF` · **Stone (`--bg-stone`):** `#F3EFE4`
- **Primary Ink (`--ink-primary`):** `#20241E` · **Secondary:** `#4E584B` · **Muted:** `#656E61`
- **Camp Pine (`--camp-pine` / `--bg-ink`):** `#1E5631` (`--camp-pine-dark`: `#143B21`)
- **Camp Flame (`--camp-flame`):** `#E85D04` (hover `#C44D00`)
- **Camp Sun (`--camp-sun`):** `#F4B400` (hover `#DDA200`)
- **Camp River (`--camp-river`):** `#1B4F72` · **Camp Teal:** `#0F766E`
- **Semantic Status:** OK `#1E6B3E` · Warn `#B45309` · Danger `#B91C1C`

## 4. Signature Moments & Motion
1. **Hero vào cảnh stagger + Marquee Retro Camp:** Dải chữ chạy ngang vàng nắng ngay dưới thanh đặt lịch.
2. **Auth 2 cột color-block:** Cổng Khách xanh thông + ảnh bo góc viền vàng; cổng Nhân viên xanh sông đậm.
3. **Sidebar Staff & Admin nổi bật:** Nền xanh thông đậm, viền vàng, tab đang chọn vàng mù tạt.
4. **Animation CSS thuần (tôn trọng `prefers-reduced-motion`):** Hover nảy đàn hồi (`cubic-bezier(0.34, 1.56, 0.64, 1)`), pulse badge mở cửa, modal scale-in và scroll-reveal qua `IntersectionObserver`.
