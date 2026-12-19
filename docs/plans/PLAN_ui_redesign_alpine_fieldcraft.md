# Kế Hoạch Nâng Cấp Giao Diện GearGo — Alpine Fieldcraft (`/dev-core plan` Solo)

> **Dự án:** `GearGo_Webapp`  
> **Chế độ:** Solo (`/dev-core plan` mục 1.3 & 2B + `/dev-core ui-design` Chế độ A + `/deep-clarify full`)  
> **Ngày khóa ngữ cảnh & `search_web`:** `2026-12-19`  
> **Bàn giao xuyên phiên (`raymond-brain`):** Chia **2 đợt độc lập** — hoàn tất & kiểm định **Đợt 1 (`TASK-01..03`)** trước, sau đó bàn giao **Đợt 2 (`TASK-04..05`)** qua `checkpoint`/`end`.

---

## 1. Mục Tiêu, Ranh Giới & Quy Ước Kỹ Thuật

### 1.1 Mục tiêu & Decision Lock
1. **Chuyển hệ thống cấu hình về API thật chuyên nghiệp:** Xóa bỏ biến `VITE_USE_MOCK` khỏi `frontend/.env`, `.github/workflows/ci.yml`, `README.md` và rút gọn `isRealApiEnabled()` trong `frontend/src/services/apiClient.ts` về `Boolean(API_BASE)` (mặc định chạy API thật khi có `VITE_API_URL`, vẫn giữ Vitest unit test chạy độc lập không cần Backend).
2. **Nâng cấp nhận diện sang hướng `Alpine Fieldcraft` (Editorial Outdoor × Technical Spec-Sheet):**
   - **Bảng màu WCAG 2.2 AA:** Nền đá phấn `#F5F4F0` · Bề mặt `#FFFFFF` · Nền phụ `#ECEAE3` · Viền kỹ thuật `#DCD9CF` · Chữ chính `#121E18` (AAA >14:1) · Primary xanh thông sâu `#143326` · Secondary `#24533F` · CTA Accent **Signal Ember `#BE4A17`** (hover `#9F3C11`, contrast **5.03:1** với chữ trắng thay `#E07A43` cũ ~3.1:1).
   - **Typography:** Display `Bricolage Grotesque` · Body tiếng Việt `Be Vietnam Pro` · Giá/mã/số liệu `JetBrains Mono` (`font-variant-numeric: tabular-nums`).
   - **Anti-AI-Slop:** Cắt bỏ nền kem vàng + terracotta mặc định, bỏ card bo tròn đổ bóng mờ lặp mọi khối, bỏ eyebrow ALL-CAPS vô nghĩa, phân cấp radius rõ (`12px` khối lớn / `8px` input & nút / `4px` tag kỹ thuật), chuyển sang bố cục spec-sheet gọn và chính xác.
3. **2 Signature Moments (Đợt 1):**
   - **SM-1 — Floating Date & Availability Dock:** Thanh chọn lịch thuê nổi sắc nét trên Hero + thanh lọc sticky trên `/products` + thanh tóm tắt lịch/giỏ dính đáy trên Mobile (`375px`), đồng bộ tức thì số ngày block 24h, tồn kho thật và ước tính giá.
   - **SM-2 — Combo / Kit Builder trực quan:** Trên `/combos`, bổ sung thẻ quy mô nhóm & tải cốp (*2 người · Vừa cốp sedan*, *1–2 người · Balo trekking*...), checklist món đồ trong bộ kèm tình trạng sẵn kho thật & stepper `tabular-nums`, thêm cả bộ qua API `POST /api/gio-thue/them-bo-do`.
4. **Zero-Behavior-Change:** Giữ nguyên 100% logic nghiệp vụ, hợp đồng API Backend và toàn bộ semantic/test selector của Vitest & Playwright 71 UCs.

### 1.2 Ranh giới `In-Scope` vs `Out-of-Scope`

| Nhóm | In-Scope | Out-of-Scope |
|---|---|---|
| **Đợt 1 (`TASK-01..03`)** | Dọn `VITE_USE_MOCK`; cập nhật Design System (`DESIGN.md`, `index.css`, `tokens.css`, `surfaces.css`, `controls.css`, `layout.css`, `animations.css`); nâng cấp `PublicHeader`, `PublicFooter`, `AuthLayout`, `Landing*`, `Products*`, `Combos*`, `Cart/Checkout/MyOrders/Profile/Chatbot/Auth` CSS & 2 Signature Moments; kiểm định thật trên Backend `:5000` + FE `:8443` (Desktop `1440px` + Mobile `375px`) + Vitest + Playwright PH1–PH3. | Không đổi Backend C#, Migration, API DTO hay logic tính giá/tồn kho; không xóa ~80 chỗ gọi `isRealApiEnabled()` phục vụ Vitest; không tạo `prototype/` rời. |
| **Đợt 2 (`TASK-04..05`)** | Nâng cấp `DashboardLayout`, `DashboardSidebar`, `DashboardTopbar`, `staff.css`, `staff-ops.css`, `reconciliation.css`, `admin.css`, `admin-dashboard.css` theo chuẩn `Alpine Fieldcraft` (bảng spec-sheet, badge Màu+Icon+Nhãn, `tabular-nums`, responsive); regression Playwright PH4–PH10. | Không đổi luồng phân quyền RBAC `[RequirePermission]` hay tách lại kiến trúc hook vận hành. |

### 1.3 Nguồn khảo sát & Code thật đã quét (`2026-12-19`)
- **Benchmark UX (`search_web`):** REI Rentals, Kit Lender, Arrive Outdoors, Snow Peak (*calendar-first*, *kit-in-a-box*, sticky mobile booking bar, checklist phụ kiện).
- **Files nền dùng chung (điểm nóng cần bảo vệ):** `frontend/src/index.css`, `frontend/src/styles/tokens.css`, `frontend/src/styles/surfaces.css`, `frontend/src/styles/controls.css`, `frontend/src/services/apiClient.ts`, `frontend/src/layouts/components/PublicHeader.tsx`, `frontend/src/modules/catalog/products/ProductFiltersBar.tsx`.
- **Playwright selector invariants đã xác minh:**
  - `PublicHeader`: `<nav aria-label="Điều hướng chính">` với nhãn chính xác `"Thuê đồ"`, `"Cách thuê"`, `"Combo"`, `"Đơn thuê"`, `"Tài khoản"`.
  - `/products`: heading `/Tìm đồ cho chuyến đi/i`, chuỗi `/sản phẩm phù hợp/i`, và **chỉ đúng 2 `<input type="date">`** (`nth(0)` = ngày nhận, `nth(1)` = ngày trả — **CẤM** nhân đôi `<input type="date">` trên sticky mobile bar).
  - `/combos`: nút `aria-label="Tăng số lượng ..."`, `aria-label="Giảm số lượng ..."`, `aria-label="Xóa ... khỏi combo"`, `#combo-pickup-date`, `#combo-return-date`, nút thêm cả combo vào giỏ.

### 1.4 Cut-list `P0 / P1 / P2` & Solo Timebox
- **Timebox ước tính:** Đợt 1 ~4h (đã trừ 20% buffer kiểm định) · Đợt 2 ~4h.
- **`P0 (Blocker — Đợt 1):`** `TASK-01` (dọn `VITE_USE_MOCK`), `TASK-02` (Design System & contrast AA), `TASK-03` (Storefront/Combo/Auth + 2 Signature Moments + build/Vitest/Playwright xanh).
- **`P1 (Major — Đợt 2):`** `TASK-04` (Staff Ops & Reconciliation), `TASK-05` (Admin Dashboard & Regression PH4–PH10).
- **`P2 (Parking Lot — để sau nếu dư giờ):`** Tách nhỏ các file CSS legacy `> 1,500 dòng` (`landing-products.css`, `customer-portal.css`, `staff-ops.css`, `admin-dashboard.css`) thành sub-module CSS `≤ 300 dòng/file` (không làm lẫn vào đợt chỉnh thẩm mỹ để giữ diff gọn & 0 rủi ro specificity).

---

## 2. Chi Tiết Thực Thi — Đợt 1 (Storefront, Auth & API Thật)

### TASK-01 `[P0]` — Gỡ sạch `VITE_USE_MOCK` & Khóa cấu hình chạy API thật
> **`[Sec: Config Hygiene]`** Không in/lộ secret trong `.env`, không đổi cơ chế xác thực Bearer token.
- **Owner:** Solo | **Branch:** `refactor/ui-alpine-fieldcraft` | **Ước lượng:** `0.5h` | **Phụ thuộc:** Không

#### 1.0 Phạm vi, Quy tắc Nghiệp vụ & Bảng API / Màn hình
- **Thành phần sở hữu:** `frontend/.env`, `.github/workflows/ci.yml`, `frontend/src/services/apiClient.ts`, `README.md`.
- **Method chính cần sửa:** FE: `isRealApiEnabled()` trong `frontend/src/services/apiClient.ts`.
- **Checklist Nghiệp vụ Chi tiết:**
  - [ ] Xóa dòng `VITE_USE_MOCK=false` khỏi `frontend/.env` (chỉ giữ `VITE_API_URL=http://localhost:5000`).
  - [ ] Xóa 2 khai báo `VITE_USE_MOCK: "false"` khỏi `.github/workflows/ci.yml`.
  - [ ] Rút gọn `isRealApiEnabled()` thành `return Boolean(API_BASE);` (khi có `VITE_API_URL` luôn chạy Backend thật; trong Vitest không nạp `VITE_API_URL` nên tự cô lập unit test mà không cần cờ `VITE_USE_MOCK`).
  - [ ] Cập nhật `README.md` bỏ hướng dẫn `VITE_USE_MOCK=true` thiếu chuyên nghiệp.

#### 1.A Thành phần phải bàn giao (File Checklist Chi Tiết)
| Thao tác | Đường dẫn file chính xác | Thay đổi cụ thể |
|---|---|---|
| `[MODIFY]` | `frontend/.env` | Xóa `VITE_USE_MOCK=false`, giữ `VITE_API_URL=http://localhost:5000`. |
| `[MODIFY]` | `.github/workflows/ci.yml` | Xóa 2 dòng `VITE_USE_MOCK: "false"` ở job FE build/test. |
| `[MODIFY]` | `frontend/src/services/apiClient.ts` | Sửa `isRealApiEnabled()` → `return Boolean(API_BASE);`. |
| `[MODIFY]` | `README.md` | Bỏ đoạn hướng dẫn đặt `VITE_USE_MOCK=true` ở Bước 3. |

#### 1.B Hợp đồng DTO / Env Schema
| Tên Schema | Trường hợp lệ | Ràng buộc |
|---|---|---|
| `frontend/.env` | `VITE_API_URL` (hoặc `VITE_API_BASE_URL`) | Chỉ chứa URL Backend, không chứa secret/cờ mock. |

#### 1.C Hợp đồng Method
| Method & Input | Output | Tác động |
|---|---|---|
| `isRealApiEnabled()` | `boolean` | Trả `true` khi `API_BASE` khác rỗng (`http://localhost:5000` hoặc URL deploy); trả `false` khi test unit cô lập không cấu hình API URL. |

#### 1.D Trình tự Triển khai & Pitfalls
1. Sửa `frontend/src/services/apiClient.ts` (`isRealApiEnabled()`).
2. Dọn `frontend/.env`, `.github/workflows/ci.yml`, `README.md`.
3. Chạy `git grep -n "VITE_USE_MOCK"` xác nhận 0 kết quả còn sót.
4. Chạy `npm --prefix frontend test` xác nhận toàn bộ Vitest vẫn xanh.
5. **⚠️ Pitfalls:** Không ép `isRealApiEnabled()` luôn trả `true` cứng vì `frontend/test/phanHe1To5.test.tsx` & `phanHe6To10.test.tsx` render component không có Backend live sẽ bị lỗi network.

#### 1.E Ví dụ Contract
Không đổi API JSON contract.

#### 1.F Bảng Mã Lỗi
Không phát sinh mã lỗi mới.

#### 1.G Bảng Ca Kiểm Tra (`T01-A01..A03`) & Đóng Task
| Mã ca | Kịch bản | Kết quả bắt buộc |
|---|---|---|
| `T01-A01` | `git grep -n "VITE_USE_MOCK"` toàn repo + kiểm tra `frontend/.env` | 0 kết quả `VITE_USE_MOCK`. |
| `T01-A02` | `npm --prefix frontend test` (Vitest) | 100% test files pass. |
| `T01-A03` | Mở `http://localhost:8443` với Backend `:5000` đang chạy | `DemoRoleBanner` ẩn hoàn toàn, mọi dữ liệu nạp từ `/api/*` thật. |

- **Lệnh bàn giao:** `/dev-core refactor` → `/dev-core test-code`.

---

### TASK-02 `[P0]` — Nâng cấp Design System Toàn Cục (`Alpine Fieldcraft`) & Khung Layout Public/Auth
> **`[Sec: XSS/A11y]`** Không dùng `innerHTML`, đảm bảo focus ring rõ (`:focus-visible`) và contrast chữ/nút `≥ 4.5:1` (WCAG 2.2 AA).
- **Owner:** Solo | **Branch:** `refactor/ui-alpine-fieldcraft` | **Ước lượng:** `1.2h` | **Phụ thuộc:** `TASK-01`

#### 2.0 Phạm vi, Quy tắc Nghiệp vụ & Bảng Màn hình
- **Thành phần sở hữu:** `frontend/DESIGN.md`, `frontend/src/index.css`, `frontend/src/styles/tokens.css`, `frontend/src/styles/surfaces.css`, `frontend/src/styles/controls.css`, `frontend/src/styles/layout.css`, `frontend/src/styles/animations.css`, `frontend/src/layouts/components/PublicHeader.tsx`, `frontend/src/layouts/components/PublicFooter.tsx`, `frontend/src/layouts/AuthLayout.tsx`.
- **Checklist Nghiệp vụ & Thẩm mỹ Chi tiết:**
  - [ ] Nạp 3 Google Fonts tiếng Việt chuẩn trong `index.css`: `Bricolage Grotesque` (Display), `Be Vietnam Pro` (Body), `JetBrains Mono` (Mono/Price/Code).
  - [ ] Cập nhật toàn bộ CSS custom properties trong `tokens.css` theo bảng màu **Alpine Fieldcraft** (`#F5F4F0`, `#FFFFFF`, `#ECEAE3`, `#DCD9CF`, `#121E18`, `#143326`, `#24533F`, `#BE4A17`, `#9F3C11`).
  - [ ] Gắn `font-variant-numeric: tabular-nums` mặc định cho số liệu, giá tiền, mã thiết bị và KPI.
  - [ ] Siết lại `surfaces.css` & `controls.css`: giảm border-radius đồng loạt quá lớn về phân cấp rõ (`12px` panel / `8px` button & input / `4px` spec tag), bỏ bóng đổ dày vô nghĩa, dùng viền kỹ thuật `1px solid var(--color-bone)`.
  - [ ] Tinh chỉnh `PublicHeader`, `PublicFooter`, `AuthLayout` đồng bộ nền xanh thông sâu `#143326` + nhấn `#BE4A17`, giữ nguyên 100% `<nav aria-label="Điều hướng chính">` và mọi link/button hiện có.

#### 2.A Thành phần phải bàn giao (File Checklist Chi Tiết)
| Thao tác | Đường dẫn file chính xác | Thay đổi cụ thể |
|---|---|---|
| `[MODIFY]` | `frontend/DESIGN.md` | Cập nhật tài liệu Design System sang `Alpine Fieldcraft` (màu, font, contrast, spec-sheet). |
| `[MODIFY]` | `frontend/src/index.css` | Đổi `@import` Google Fonts sang `Bricolage Grotesque`, `Be Vietnam Pro`, `JetBrains Mono`. |
| `[MODIFY]` | `frontend/src/styles/tokens.css` | Cập nhật `@theme` palette, `--font-display`, `--font-mono`, `--radius-*`, `--shadow-*`, `tabular-nums`. |
| `[MODIFY]` | `frontend/src/styles/surfaces.css` | Chuẩn hóa `.card-panel`, `.kpi-card`, `.badge`, `.modal-container` theo thẩm mỹ kỹ thuật phẳng sạch. |
| `[MODIFY]` | `frontend/src/styles/controls.css` | Chuẩn hóa `.btn*`, `.form-input/select/textarea` với contrast AA `#BE4A17` và focus ring chuẩn. |
| `[MODIFY]` | `frontend/src/styles/animations.css` | Giảm hiệu ứng bay nhảy generic (`.card-hover-lift` nâng tinh tế `2px`, tôn trọng `prefers-reduced-motion`). |
| `[MODIFY]` | `frontend/src/layouts/components/PublicHeader.tsx` | Đồng bộ màu nền `#143326`, logo badge `#BE4A17`, giữ nguyên `aria-label` và nhãn nav. |
| `[MODIFY]` | `frontend/src/layouts/components/PublicFooter.tsx` | Đồng bộ nền `#0F241B`, typography & đường phân cách kỹ thuật. |
| `[MODIFY]` | `frontend/src/layouts/AuthLayout.tsx` | Đồng bộ nền Alpine Pine tinh gọn, thẻ form tương phản cao. |

#### 2.B Hợp đồng Token CSS (Giữ tương thích ngược 100%)
Giữ nguyên tên tất cả biến hiện hữu (`--color-bark`, `--color-forest`, `--color-moss`, `--color-amber`, `--color-amber-hover`, `--color-cream`, `--color-parchment`, `--color-bone`, `--color-charcoal`, `--font-display`, `--font-body`, `--font-mono`) để **toàn bộ 71 màn hình hưởng lợi ngay** mà không gãy bất kỳ class nào.

#### 2.C Hợp đồng Component Layout
Không đổi props (`PublicHeaderProps`, `AuthLayoutProps`) hay route `<Link>`/`<NavLink>`.

#### 2.D Trình tự Triển khai & Pitfalls
1. Cập nhật `frontend/src/index.css` và `frontend/src/styles/tokens.css` trước.
2. Cập nhật `surfaces.css`, `controls.css`, `animations.css` và `frontend/DESIGN.md`.
3. Cập nhật sắc độ hardcoded hex (`#163528`, `#D46931`, `#132A1F`) trong `PublicHeader.tsx`, `PublicFooter.tsx`, `AuthLayout.tsx` về biến CSS `var(--color-*)`.
4. **⚠️ Pitfalls:** Không bỏ `@layer base` trong `tokens.css` vì Tailwind v4 sẽ bị ghi đè utility `text-xs`/`font-bold`. Kiểm tra header Mobile `375px` khi đã đăng nhập không bị tràn ngang.

#### 2.E Ví dụ Contract
Không áp dụng (Design tokens & layout).

#### 2.F Bảng Mã Lỗi
Không áp dụng.

#### 2.G Bảng Ca Kiểm Tra (`T02-A01..A03`) & Đóng Task
| Mã ca | Kịch bản | Kết quả bắt buộc |
|---|---|---|
| `T02-A01` | `npm --prefix frontend run build` | Build Vite + Tailwind v4 0 lỗi, 0 warning CSS. |
| `T02-A02` | Kiểm tra contrast CTA chính (`#BE4A17` trên `#FFFFFF` & chữ trắng trên `#BE4A17`) | Đạt `≥ 4.5:1` (WCAG 2.2 AA). |
| `T02-A03` | Mở `/` và `/login` trên `1440px` & `375px` | Font `Bricolage Grotesque` + `Be Vietnam Pro` + `JetBrains Mono` hiển thị tiếng Việt có dấu sắc nét, 0 `overflow-x`. |

- **Lệnh bàn giao:** `/dev-core ui-design` → `/dev-core test-code`.

---

### TASK-03 `[P0]` — Nâng cấp Storefront, Auth & 2 Signature Moments (Đợt 1)
> **`[Sec: Zero-XSS & Selector-Safe]`** Render dữ liệu thuần React (0 `innerHTML`); giữ nguyên 100% selector Playwright PH1–PH3.
- **Owner:** Solo | **Branch:** `refactor/ui-alpine-fieldcraft` | **Ước lượng:** `2.3h` | **Phụ thuộc:** `TASK-02`

#### 3.0 Phạm vi, Quy tắc Nghiệp vụ & Bảng Màn hình
- **Thành phần sở hữu:**
  - **Landing & SM-1:** `LandingHeroBooking.tsx`, `LandingCategoriesFeatured.tsx`, `LandingStepsFaq.tsx`, `landing-products.css`.
  - **Products & SM-1:** `ProductsView.tsx`, `ProductFiltersBar.tsx`, `ProductCard.tsx`, `ProductDetailView.tsx`.
  - **Combos & SM-2:** `comboPresets.ts`, `comboPresetData.ts`, `CombosView.tsx`, `ComboCustomizerPanel.tsx`, `combos.css`.
  - **Customer Portal, Chatbot & Auth:** `customer-portal.css`, `chatbot-widget.css`, `auth.css`.
- **Checklist Nghiệp vụ & Signature Moments:**
  - [ ] **SM-1 (Floating Date & Availability Dock):**
    - Trên Hero (`LandingHeroBooking.tsx`): Nâng cấp thanh đặt lịch nổi thành **Field Dispatch Dock** — hiển thị rõ chọn nhanh khung thời gian gợi ý (`Cuối tuần 2N1Đ`, `Chuyến 3 ngày`) + hiển thị trạng thái block 24h & số lượng thiết bị khả dụng thật từ `app.products`/`app.getAvailable`.
    - Trên `/products`: Biến thanh lịch trong `ProductFiltersBar` sắc nét hơn, bổ sung **Mobile Sticky Rental Bar** ở đáy màn hình `< 768px` hiển thị khoảng ngày đã chọn + số món trong giỏ + nút đi nhanh tới Giỏ thuê hoặc cuộn lên chọn lịch (**không tạo thêm `<input type="date">`** để giữ nguyên `nth(0)/nth(1)` cho Playwright).
  - [ ] **SM-2 (Combo / Kit Builder trực quan):**
    - Bổ sung metadata quy mô tải gọn (`packScale`, VD: `"Vừa cốp sedan · ~9 kg"`, `"Gọn xe 7 chỗ · ~18 kg"`, `"Balo 45L · ~4.8 kg"`) vào `PresetCombo` trong `comboPresets.ts` & `comboPresetData.ts`.
    - Trên `CombosView` & `ComboCustomizerPanel`: Hiển thị thanh **Kit Checklist** (số hạng mục sẵn sàng trong kho / tổng hạng mục bộ mẫu) + tag tải cốp/quy mô + bảng tổng hợp giá thuê/tiền cọc dạng spec-sheet `tabular-nums`.
  - [ ] **Anti-AI-Slop trên Landing & ProductCard:**
    - Loại bỏ eyebrow ALL-CAPS thừa thãi & bỏ hiệu ứng gradient/bóng mờ nặng trên `.lp-hero`, `.lp-product-card`, `.lp-step-card`.
    - Thay thẻ sản phẩm thành bố cục **Technical Gear Card**: ảnh tỷ lệ đồng nhất, tag tồn kho màu+icon+nhãn rõ ràng, giá thuê/ngày + tiền cọc dùng `JetBrains Mono` (`tabular-nums`), hiển thị ước tính tổng tiền ngay khi chọn lịch.
  - [ ] **Đồng bộ Portal, Chatbot & Auth:** Cập nhật màu hardcoded cũ (`#E07A43`, `#1B3F2F`, `#F8F6F0`) sang token `Alpine Fieldcraft` trong `landing-products.css`, `combos.css`, `customer-portal.css`, `chatbot-widget.css`, `auth.css`.

#### 3.A Thành phần phải bàn giao (File Checklist Chi Tiết)
| Thao tác | Đường dẫn file chính xác | Thay đổi cụ thể |
|---|---|---|
| `[MODIFY]` | `frontend/src/modules/marketing/landing/LandingHeroBooking.tsx` | Nâng cấp Hero editorial & SM-1 Floating Date Dock (thêm quick presets 2N1Đ/3N + hiển thị số mẫu sẵn sàng theo lịch). |
| `[MODIFY]` | `frontend/src/modules/marketing/landing/LandingCategoriesFeatured.tsx` | Bỏ eyebrow ALL-CAPS thừa, nâng cấp header & product cards đồng bộ `tabular-nums`. |
| `[MODIFY]` | `frontend/src/modules/marketing/landing/LandingStepsFaq.tsx` | Bỏ eyebrow thừa, tinh gọn step cards & FAQ dạng spec-sheet sạch. |
| `[MODIFY]` | `frontend/src/modules/catalog/ProductsView.tsx` | Thêm Mobile Sticky Summary Bar (`< 768px`, chỉ đọc + nút cuộn chọn ngày / mở giỏ, 0 duplicate date input). |
| `[MODIFY]` | `frontend/src/modules/catalog/products/ProductCard.tsx` | Hiển thị badge trạng thái có icon+nhãn, `tabular-nums` cho giá thuê/cọc/ước tính nhiều ngày. |
| `[MODIFY]` | `frontend/src/modules/combos/comboPresets.ts` | Thêm trường optional `packScale?: string` vào `PresetCombo`. |
| `[MODIFY]` | `frontend/src/modules/combos/comboPresetData.ts` | Điền `packScale` thực tế dã ngoại cho 4 bộ preset. |
| `[MODIFY]` | `frontend/src/modules/combos/CombosView.tsx` | Hiển thị `packScale` trên thẻ preset, bỏ eyebrow/badge thừa kiểu AI template. |
| `[MODIFY]` | `frontend/src/modules/combos/ComboCustomizerPanel.tsx` | Thêm dải **Kit Readiness Checklist** (số món sẵn sàng + `packScale`) & nâng cấp bảng tóm tắt `tabular-nums`. |
| `[MODIFY]` | `frontend/src/styles/views/landing-products.css` | Áp dụng hệ `Alpine Fieldcraft` cho Hero, Dock, Catalog, Product Detail & Mobile Sticky Bar. |
| `[MODIFY]` | `frontend/src/styles/views/combos.css` | Áp dụng hệ `Alpine Fieldcraft` cho Kit Builder, checklist & bảng tổng hợp. |
| `[MODIFY]` | `frontend/src/styles/views/customer-portal.css` | Đồng bộ token màu, viền kỹ thuật, `tabular-nums` cho Cart, Checkout, MyOrders, Profile. |
| `[MODIFY]` | `frontend/src/styles/views/chatbot-widget.css` | Đồng bộ nút mở widget & khung chat sang `#143326` / `#BE4A17` / `#F5F4F0`. |
| `[MODIFY]` | `frontend/src/styles/auth.css` | Đồng bộ form đăng nhập/đăng ký/quên mật khẩu sang token mới. |

#### 3.B Hợp đồng DTO / Props
- `PresetCombo`: chỉ bổ sung `packScale?: string` (optional, 100% tương thích ngược với `comboPresets.test.ts`).
- Không thay đổi props của `ProductCard`, `ProductFiltersBar`, `ComboCustomizerPanel` hay bất kỳ DTO Backend nào.

#### 3.C Hợp đồng Method / Hook
Không đổi chữ ký `useProductsCatalog`, `useCombosPage`, `useCartAndOrderActions`. Quick-preset chọn ngày trên `LandingHeroBooking` gọi trực tiếp `app.setPickupDate` / `app.setReturnDate` thông qua `addDaysToDateStr(todayStr, ...)` đã có sẵn trong `customerUtils.ts`.

#### 3.D Trình tự Triển khai & Pitfalls
1. Sửa `comboPresets.ts` + `comboPresetData.ts` + `CombosView.tsx` + `ComboCustomizerPanel.tsx` + `combos.css` (SM-2).
2. Sửa `LandingHeroBooking.tsx`, `LandingCategoriesFeatured.tsx`, `LandingStepsFaq.tsx`, `ProductsView.tsx`, `ProductCard.tsx` + `landing-products.css` (SM-1 & Storefront).
3. Đồng bộ `customer-portal.css`, `chatbot-widget.css`, `auth.css` về biến CSS `Alpine Fieldcraft`.
4. Chạy `npm --prefix frontend run build` + `npm --prefix frontend test` (Vitest).
5. Khởi chạy Backend thật (`http://localhost:5000`) & Frontend (`http://localhost:8443`), kiểm tra trực quan Desktop `1440px` & Mobile `375px` trên trình duyệt thật và chạy Playwright E2E (`phan_he_01`, `phan_he_02`, `phan_he_03`, `routing_react_router_v7`, `chatbot_widget_e2e`).
6. **⚠️ Pitfalls:**
   - Tuyệt đối không thêm `<input type="date">` thứ 3 trên `/products` (sẽ làm lệch `page.locator('input[type="date"]').nth(0/1)` trong `phan_he_02.spec.ts`).
   - Giữ nguyên text nút/heading mà Playwright assert (`Tìm đồ cho chuyến đi`, `sản phẩm phù hợp`, `Khám phá đồ thuê`, `Combo`, `Thuê đồ`).
   - Kiểm tra z-index của Mobile Sticky Rental Bar (`z-30`) thấp hơn Floating Chatbot (`z-50`) và Modal (`z-80`/`z-300`), tránh đè nút chat trên mobile `375px`.

#### 3.E Ví dụ Contract
Không đổi API contract.

#### 3.F Bảng Mã Lỗi
Không đổi mã lỗi.

#### 3.G Bảng Ca Kiểm Tra (`T03-A01..A05`) & Đóng Task
| Mã ca | Kịch bản | Kết quả bắt buộc |
|---|---|---|
| `T03-A01` | Build & Vitest (`npm run build && npm test`) | 100% pass, 0 TS error. |
| `T03-A02` | Duyệt thực tế trên API thật (`:5000` + `:8443`): `/`, `/products`, `/combos`, `/login`, `/staff/login` ở Desktop `1440px` & Mobile `375px` | 0 lỗi Console/Network 5xx, 0 `overflow-x`, dấu tiếng Việt + `tabular-nums` rõ nét. |
| `T03-A03` | Test SM-1: Bấm chọn nhanh `Cuối tuần 2N1Đ` trên Hero → chuyển sang `/products` | Ngày thuê đồng bộ, số tồn kho thật cập nhật, giá dự kiến nhiều ngày hiện chính xác. |
| `T03-A04` | Test SM-2: Chọn 4 bộ mẫu trên `/combos`, kiểm tra `packScale` + Kit Checklist → bấm thêm vào giỏ (khi đã đăng nhập) | Gọi `POST /api/gio-thue/them-bo-do` thành công, không vỡ layout mobile. |
| `T03-A05` | Playwright E2E PH1, PH2, PH3 + `routing_react_router_v7` + `chatbot_widget_e2e` | Toàn bộ spec xanh 100%. |

- **Lệnh bàn giao:** `/dev-core ui-design` → `/dev-core test-code`.

---

## 3. Chi Tiết Thực Thi — Đợt 2 (Handoff Cho Phiên Sau Qua `raymond-brain`)

### TASK-04 `[P1]` — Nâng cấp Khu Vận Hành Nhân Viên (`/staff`: Bàn giao, Nhận trả, Đối soát, Kho)
> **`[Sec: RBAC-Safe]`** Giữ nguyên cơ chế ẩn/hiện tab theo `PermissionsContext` và mọi nút thao tác nghiệp vụ.
- **Owner:** Solo | **Branch:** `refactor/ui-alpine-fieldcraft-ops` | **Ước lượng:** `2.0h` | **Phụ thuộc:** `TASK-03` (sau khi duyệt Đợt 1)

#### 4.0 Phạm vi, Quy tắc Nghiệp vụ & Bảng Màn hình
- **Thành phần sở hữu:** `DashboardLayout.tsx`, `DashboardSidebar.tsx`, `DashboardTopbar.tsx`, `staff.css`, `staff-ops.css`, `reconciliation.css`.
- **Checklist Nghiệp vụ Chi tiết:**
  - [ ] Đồng bộ Sidebar & Topbar sang bảng màu `#143326` / `#F5F4F0` / `#BE4A17` với đường kẻ kỹ thuật rõ ràng, không dùng viền side-tab dày cũ.
  - [ ] Nâng cấp bảng đơn thuê, màn chuẩn bị/bàn giao, màn nhận trả & phiếu đối soát (`ReconciliationSheet`) theo kiểu **Operational Spec-Sheet**: mật độ thông tin hợp lý, tiền thuê/cọc/phụ phí/hoàn tiền căn phải `JetBrains Mono` (`tabular-nums`), badge trạng thái đủ `Màu + Icon + Nhãn`.
  - [ ] Đảm bảo responsive bảng vận hành có scroll ngang sạch trong wrapper (không tràn viewport `375px`/`768px`).

#### 4.A Thành phần phải bàn giao (File Checklist Chi Tiết)
| Thao tác | Đường dẫn file chính xác | Thay đổi cụ thể |
|---|---|---|
| `[MODIFY]` | `frontend/src/layouts/components/DashboardSidebar.tsx` | Đồng bộ màu nền/active state theo `Alpine Fieldcraft`, giữ nguyên `aria-label` và nhãn tab. |
| `[MODIFY]` | `frontend/src/layouts/components/DashboardTopbar.tsx` | Tinh gọn topbar, đồng bộ badge vai trò & tìm kiếm nhanh. |
| `[MODIFY]` | `frontend/src/styles/staff.css` | Đồng bộ token màu, border mảnh `1px`, typography bảng vận hành. |
| `[MODIFY]` | `frontend/src/styles/views/staff-ops.css` | Cập nhật màu hardcoded cũ sang CSS tokens, tăng rõ ràng cho hàng đợi bàn giao/nhận trả/bảo trì. |
| `[MODIFY]` | `frontend/src/styles/views/reconciliation.css` | Nâng cấp bảng đối soát tiền cọc/phụ phí/hoàn tiền (`tabular-nums`, cột số căn phải rõ ràng). |

#### 4.B Hợp đồng DTO / Props
Không đổi DTO hay props component.

#### 4.C Hợp đồng Method / Hook
Không đổi logic `useHandoverMutations`, `useReturnMutations`, `useReconciliationActions`.

#### 4.D Trình tự Triển khai & Pitfalls
1. Quét màu hardcoded `#E07A43` / `#1B3F2F` / `#F8F6F0` trong `staff.css`, `staff-ops.css`, `reconciliation.css` bằng `rg -n`.
2. Cập nhật `DashboardSidebar` + `DashboardTopbar` + 3 file CSS vận hành.
3. Chạy build + Vitest + kiểm tra trực quan `/staff` bằng tài khoản `staff@geargo.vn` (`GearGo@2026`).
4. **⚠️ Pitfalls:** Giữ nguyên thứ tự và tên nút trong `rbac_topbar_pagination_e2e.spec.ts` và `phan_he_04`/`phan_he_05`/`phan_he_06`/`phan_he_07`.

#### 4.E–4.F Contract & Mã Lỗi
Không đổi.

#### 4.G Bảng Ca Kiểm Tra (`T04-A01..A03`) & Đóng Task
| Mã ca | Kịch bản | Kết quả bắt buộc |
|---|---|---|
| `T04-A01` | Đăng nhập `staff@geargo.vn`, duyệt tab Đơn thuê, Bàn giao, Nhận trả, Đối soát, Kho | Số liệu tiền căn thẳng hàng (`tabular-nums`), 0 vỡ layout, 0 lỗi Console. |
| `T04-A02` | Playwright `phan_he_04.spec.ts`, `phan_he_05.spec.ts`, `rbac_topbar_pagination_e2e.spec.ts` | Pass 100%. |
| `T04-A03` | Responsive mobile/tablet (`375px`, `768px`) cho sidebar drawer & bảng | Đóng/mở drawer mượt, 0 `overflow-x` toàn trang. |

- **Lệnh bàn giao:** `/dev-core ui-design` → `/dev-core test-code`.

---

### TASK-05 `[P1]` — Nâng cấp Khu Quản Trị Admin & Regression Toàn Hệ Thống
> **`[Sec: RBAC-Safe]`** Giữ nguyên phân quyền động `PermissionsTab`, audit logs & báo cáo tài chính.
- **Owner:** Solo | **Branch:** `refactor/ui-alpine-fieldcraft-ops` | **Ước lượng:** `2.0h` | **Phụ thuộc:** `TASK-04`

#### 5.0 Phạm vi, Quy tắc Nghiệp vụ & Bảng Màn hình
- **Thành phần sở hữu:** `admin.css`, `admin-dashboard.css`, `DashboardKpiGrid.tsx`, `StatCard.tsx`.
- **Checklist Nghiệp vụ Chi tiết:**
  - [ ] Nâng cấp KPI Grid, thẻ thống kê doanh thu/tỷ lệ sử dụng thiết bị, bảng Báo cáo, Khuyến mãi, Chính sách, Phân quyền & Nhật ký hệ thống theo chuẩn `Alpine Fieldcraft`.
  - [ ] Loại bỏ các thẻ KPI gradient/viền dày side-tab cũ; dùng đường chia mảnh + typography phân cấp rõ giữa nhãn, giá trị (`JetBrains Mono`) và xu hướng.
  - [ ] Chạy Regression Test toàn diện (`npm run build`, Vitest, Playwright PH6–PH10 + `e2e_23_chuc_nang`).

#### 5.A Thành phần phải bàn giao (File Checklist Chi Tiết)
| Thao tác | Đường dẫn file chính xác | Thay đổi cụ thể |
|---|---|---|
| `[MODIFY]` | `frontend/src/components/ui/StatCard.tsx` | Chuẩn hóa layout KPI card bỏ decoration thừa, gắn `tabular-nums`. |
| `[MODIFY]` | `frontend/src/styles/admin.css` | Đồng bộ token màu, table header, filter bar. |
| `[MODIFY]` | `frontend/src/styles/views/admin-dashboard.css` | Cập nhật màu cũ sang `Alpine Fieldcraft`, tối ưu contrast biểu đồ/bảng/ma trận quyền. |

#### 5.B–5.C Contract & Method
Không đổi DTO, API hay hook.

#### 5.D Trình tự Triển khai & Pitfalls
1. Quét màu cũ trong `admin.css` & `admin-dashboard.css`.
2. Tinh chỉnh `StatCard.tsx` + 2 file CSS admin.
3. Kiểm tra trực quan bằng `admin@geargo.vn` (`GearGo@2026`) qua các tab Tổng quan, Báo cáo, Phân quyền, Nhật ký.
4. Chạy full Vitest & Playwright PH6–PH10.
5. **⚠️ Pitfalls:** Tránh thay đổi cấu trúc DOM của bảng `PermissionsTab` hoặc modal drilldown báo cáo vốn được kiểm bởi `phan_he_10.spec.ts`.

#### 5.E–5.F Contract & Mã Lỗi
Không đổi.

#### 5.G Bảng Ca Kiểm Tra (`T05-A01..A03`) & Đóng Task
| Mã ca | Kịch bản | Kết quả bắt buộc |
|---|---|---|
| `T05-A01` | Đăng nhập `admin@geargo.vn`, kiểm tra KPI, Báo cáo, Phân quyền, Audit Log ở `1440px` & `375px` | 0 lỗi Console, 0 `overflow-x`, tương phản AA. |
| `T05-A02` | Playwright `phan_he_06..10.spec.ts` | Pass 100%. |
| `T05-A03` | `npm --prefix frontend run build` & `npm --prefix frontend test` | Build sạch, 100% Vitest pass. |

- **Lệnh bàn giao:** `/dev-core ui-design` → `/dev-core test-code` → `/dev-core git-flow`.

---

## 4. Checkpoint Bàn Giao Cho `raymond-brain`
- **Mốc 1 (Sau xong Đợt 1 — `TASK-01..03`):** Gõ `checkpoint GearGo_Webapp` (nếu làm tiếp Đợt 2 ngay) hoặc `end GearGo_Webapp` để lưu exact resume point tại `TASK-04`.
- **Mốc 2 (Sau xong Đợt 2 — `TASK-04..05`):** Chạy regression + cập nhật `capture_71_ucs.mjs` (nếu cần cập nhật ảnh Chương 7) → `end GearGo_Webapp`.
