# Kế Hoạch Thực Thi (v2.1 — Chuẩn Đầy Đủ Mục 2B `/dev-core plan` + `/security-hunt` + Playwright)

> **Dự án:** `GearGo_Webapp`  
> **Chế độ:** Solo (`/dev-core plan` mục 2B + `/deep-clarify full` + `/security-hunt` Threat Tagging)  
> **Quy trình thực thi từng Task:** `/dev-core feature-build` (Mini Code Blueprint + Vertical Slice `≤ 250–300 dòng/file`) → `/dev-core test-code` (3 tầng: Pure Core Unit → Integration/Security Smoke → **Playwright E2E + Video UI**)  
> **Ngày khóa ngữ cảnh & `search_web`:** `2026-12-19`

---

## 1. Mục Tiêu & Decision Lock

### 1.1 Tóm tắt mục tiêu
1. **Xóa sạch Tư vấn AI dạng form cũ** (Backend, Frontend, 2 workflow Gemini cũ, config, unit tests & Playwright specs cũ) nhưng **giữ nguyên n8n gửi Email** (`workflow_gui_email.json`, `EmailNotificationAdapter`) và `Payments`.
2. **Thay màn hình `Tư vấn AI` thành `Combo` (`/combos`)** gồm 2 khối: *(a) Gói Combo trọn gói từ kho thật* và *(b) Bộ Combo mẫu tùy chỉnh theo chuyến đi* (khớp đúng tên danh mục PostgreSQL, chỉnh số lượng/thêm bớt món, bấm **"Thêm cả combo vào giỏ"** qua `POST /api/gio-thue/them-bo-do`). Xóa hẳn route `/ai-advisor` (không redirect).
3. **Vá lỗi mất ảnh sản phẩm & bổ sung cột `hinh_anh` cho Danh mục (`DANH_MUC_SAN_PHAM`)** xuyên suốt Migration PostgreSQL → Seeder (tự vá DB cũ & mới) → API + Upload phân quyền + URL allowlist → Admin UI (vừa upload vừa dán URL) → Trang chủ.
4. **Refactor triệt để định tuyến Frontend sang package `react-router` v7** (`<Routes>`, `<Route>`, `<Outlet>`, `useParams`, `useNavigate`, `<NavLink>`), xóa hẳn `routeMap.ts`, `CustomerPortal.tsx` và `page`/`setPage` khỏi `AppContext`.
5. **Xây dựng Floating AI Chatbot (UI kiểu ChatBot.com)** đặt ở `PublicLayout`, gọi qua **Backend Proxy siêu mỏng** (`POST /api/chatbot/messages`) → **n8n 2-workflow RAG (PGVector nội bộ + Google Gemini cấu hình động `GEMINI_MODEL` / `GEMINI_EMBEDDING_MODEL`)** đạt chuẩn phòng thủ `/security-hunt` (`hunt-llm-ai`, `hunt-rag-vector`).
6. **Kiểm chứng bắt buộc bằng Playwright (API + E2E + Video UI + Security Smoke)** theo `/dev-core test-code`, đồng bộ toàn bộ `tests/playwright/backend/` & `tests/playwright/frontend/`.

### 1.2 Ranh giới `In-Scope` vs `Out-of-Scope`

| Nhóm | In-Scope | Out-of-Scope |
|---|---|---|
| **Gỡ AI cũ & n8n** | Xóa `TuVanOptions`, `TuVanController`, `TuVanAIService` (+ `.GioHang.cs`), `GoiYBoDoService`, `TuVanDTOs`, `backend/Integrations/AI/`, `workflow_tu_van_thiet_bi_gemini.json`, `workflow_faq_ngan_gemini.json`, `frontend/src/modules/marketing/ai/*`, `AIAdvisorView.tsx`, `AIAdvisorResultPanel.tsx`, `aiAdvisorApi.ts`, tests AI cũ. **Giữ** `workflow_gui_email.json`, `geargo-smtp.json`, `EmailNotificationAdapter`, `Payments`. | Không xóa `backend/Integrations/Payments`, `backend/Integrations/Notifications`, hay `docker-compose.yml` gốc. |
| **Màn Combo** | Route `/combos`, navbar `Combo`, Footer/Hero CTA; 2 khối (Gói Combo kho + Bộ Combo mẫu tùy chỉnh); chuyển logic thêm nhiều món + tồn kho + 409 xung đột lịch sang `POST /api/gio-thue/them-bo-do`. | Không tạo bảng DB CRUD Combo riêng; không giữ redirect `/ai-advisor`. |
| **Ảnh SP & Danh mục** | Cột `hinh_anh` (`varchar(500)`, nullable) trên `DANH_MUC_SAN_PHAM`, Migration Npgsql, backfill 8 danh mục seed `/images/categories/*.jpg`, thêm `"categories"` vào `TepTinController` kèm kiểm quyền `DanhMuc_Quan`, `X-Content-Type-Options: nosniff` cho `/uploads/*`, `ImageUrlValidator`; vá `frontend/public/images/...` → `/images/...` (`SP-SAC-001`, `SP-COMBO-001`) & review `storage.geargo.vn`. | Không tải/chuyển toàn bộ ảnh Unsplash đang hoạt động tốt sang local. |
| **Routing Frontend** | Gỡ `react-router-dom`, cài `react-router@^7.x`; dùng `<Routes>/<Route>/<Outlet>/<Navigate>/useParams/useNavigate/<NavLink>`; xóa `routeMap.ts`, `CustomerPortal.tsx`, `page`/`setPage` trong `AppContext`; cập nhật đủ 22 file caller + Vitest (`MemoryRouter`) + Playwright E2E. | Không nâng cấp sang React Router Framework Mode / SSR. |
| **Chatbot AI n8n RAG** | Backend proxy `POST /api/chatbot/messages` (rate-limit + in-flight cap + Unicode smuggling strip + pre-guardrail + output sanitizer + allowlist `productIds`); `docker-compose.n8n.yml` thêm `pgvector/pgvector:pg16` (chỉ mạng nội bộ, **0 publish port ra host**); 2 workflow JSON (Ingest chỉ nguồn Admin-trusted **không ingest review khách**, + Chatbot RAG Gemini động `GEMINI_MODEL` & `GEMINI_EMBEDDING_MODEL`); Floating Widget kiểu ChatBot.com ở `PublicLayout`. | Không lưu lịch sử chat vào PostgreSQL; không cho Chatbot thực hiện thao tác ghi (tạo/hủy đơn, hoàn tiền) hoặc tra cứu đơn cá nhân (chống IDOR / Excessive Agency). |

### 1.3 Nguồn tham chiếu kỹ thuật (`Web Search First` — `2026-12-19`)
- **EF Core Npgsql Nullable Column & Backfill:** Microsoft EF Core Docs.
- **OWASP Top 10 for LLM Applications 2025 & Agentic Security Initiative (ASI) 2026:** OWASP GenAI, `hunt-llm-ai`, `hunt-rag-vector` (LLM01, LLM02/05, LLM06, LLM07, LLM08, ASI06).
- **OWASP File Upload / SSRF / Input Validation:** OWASP Cheat Sheets & `hunt-file-upload`.
- **React Router v7 Declarative Mode (React 19):** `reactrouter.com` v7 docs.
- **n8n AI Agent RAG (PGVector + Gemini Embeddings):** `n8n.io` Docs.

---

## 2. Kết Quả Kiểm Toán `/security-hunt` (Threat Tagging — 0 Active Requests)

> **Scope Lock cho pha kiểm thử (`Smoke Check`):** Chỉ chạy trên `http://localhost:5000` (API) & `http://localhost:8443` (FE) bằng tài khoản customer/admin trong `tests/playwright/helpers/testData.ts`.

| # | Bề mặt & Skill đối chiếu | Rủi ro nếu không vá | Biện pháp vá cứng bắt buộc | Task áp dụng |
|---|---|---|---|---|
| **SEC-01** | `hunt-llm-ai` (LLM01) | **Unicode / ASCII Smuggling** (`U+E0000–U+E007F`, zero-width `U+200B/C/D/FEFF`, bidi `U+202A–U+202E`) lách regex ASCII. | Normalize NFKC + xóa sạch khối `U+E0000–U+E007F`, zero-width, bidi, control chars trong `PromptInjectionGuard.cs` & n8n **trước** regex/model. | `TASK-05` |
| **SEC-02** | `hunt-llm-ai` (LLM02/05) | **Markdown-Image Zero-Click Exfil** (`![x](https://oob/...)`, `<img src=...>`) làm lộ ngữ cảnh. | Widget render **thuần text** (0 `dangerouslySetInnerHTML`, 0 markdown image) + Backend Output Sanitizer strip `![...](...)` & HTML tags. | `TASK-05`, `TASK-06` |
| **SEC-03** | `hunt-rag-vector` (LLM08/ASI06) | **Persistent Corpus Poisoning** nếu ingest `DanhGia`/review của khách. | Workflow Ingest RAG **chỉ đọc 4 nguồn Admin-trusted** (`SanPham` Đang kinh doanh, `DanhMucSanPham` Hiển thị, `ChinhSach` Hiện hành, `geargo_faq_chinh_sach.md`); **CẤM ingest `DanhGia`**. | `TASK-05` |
| **SEC-04** | `hunt-rag-vector` (LLM08) | **Exposed Vector DB Port** (`pgvector:5432` ra host) gây lộ/sửa corpus. | `pgvector` trong `docker-compose.n8n.yml` **KHÔNG khai báo `ports:` ra host**, chỉ mạng nội bộ Docker + mật khẩu từ `.env`. | `TASK-05` |
| **SEC-05** | `hunt-rag-vector` (LLM08) & `hunt-llm-ai` (LLM07) | **Source-Text & System Prompt Leakage:** lộ raw chunk, tên bảng, URL nội bộ, secret. | API không trả `sources`/raw chunk/debug error; System Prompt 0 secret/URL/table; kiểm bằng **Run-Twice Gate** (2 phiên sạch). | `TASK-05` |
| **SEC-06** | `hunt-file-upload` (BFLA) | `TepTinController` chỉ có `[Authorize]` → khách hàng thường upload được vào `categories`. | Khi `safeFolder == "categories"`, bắt buộc kiểm quyền **`DanhMuc_Quan`** qua `IAuthorizationService` → khách thường nhận **`403`**. | `TASK-01` |
| **SEC-07** | `hunt-file-upload` (MIME Sniffing) | `app.UseStaticFiles()` thiếu `X-Content-Type-Options: nosniff` cho `/uploads/*`. | Bổ sung `StaticFileOptions.OnPrepareResponse` thêm header `X-Content-Type-Options: nosniff` cho mọi file dưới `/uploads/`. | `TASK-01` |
| **SEC-08** | `hunt-llm-ai` (LLM06) | **Unbounded Consumption / Concurrent Flooding** đốt quota Gemini. | Rate limit `20 req/phút` (theo `userId`/RemoteIP) + **1 in-flight/sessionId** (`429`) + `maxOutputTokens` trên node Gemini + timeout `20s` (0 mở DB tx). | `TASK-05` |

---

## 3. Cut-list `P0 / P1 / P2`, Timebox Solo & Parking Lot

| Ưu tiên | Task | Quy trình bàn giao | Ước lượng (Solo) |
|---|---|---|---|
| **P0** | `TASK-01` — Vá ảnh SP + Cột `hinh_anh` Danh mục + Hardening Upload/StaticFiles (`SEC-06`, `SEC-07`) | `/dev-core feature-build` → `/dev-core test-code` | ~2.5h |
| **P0** | `TASK-02` — Xóa Tư vấn AI cũ (giữ n8n Email) + Chuyển `ThemBoDoAsync` sang `GioThue` | `/dev-core refactor` → `/dev-core test-code` | ~2.0h |
| **P0** | `TASK-03` — Refactor triệt để Frontend Routing sang `react-router` v7 (xóa `routeMap.ts`, `CustomerPortal.tsx`, `setPage`) | `/dev-core refactor` → `/dev-core test-code` | ~3.0h |
| **P0** | `TASK-04` — Màn hình **Combo** (`/combos`) 2 khối (Gói Combo kho + Bộ Combo mẫu tùy chỉnh) | `/dev-core feature-build` → `/dev-core test-code` | ~2.0h |
| **P1** | `TASK-05` — Chatbot Backend Proxy + n8n 2-Workflow RAG PGVector + Gemini động + 8-point Hardening (`SEC-01..05, 08`) | `/dev-core feature-build` → `/dev-core test-code` | ~3.5h |
| **P1** | `TASK-06` — Floating AI Chatbot Widget kiểu ChatBot.com (Quick Replies, Product Cards, Fallback) | `/dev-core feature-build` → `/dev-core test-code` | ~2.5h |
| **P2** | `TASK-07` — Đồng bộ Playwright PH2/PH6, dọn CSS AI cũ, cập nhật `README.md` & `integrations/n8n/README.md`, `graphify update .` | `/dev-core test-code` (Full Regression) | ~2.0h |

- **Tổng thời gian dự kiến:** ~17.5h + ~3.5h buffer (~20%).
- **Parking Lot:** Bảng CRUD Combo động trong DB; lưu lịch sử chat vào PostgreSQL; SSE token streaming; tra cứu đơn cá nhân trong Chatbot.

---

## 4. Kiến Trúc Tổng Thể (Mermaid Diagrams)

### 4.1 Cây Route `react-router` v7 (Declarative Mode)
```mermaid
flowchart TD
    BR["BrowserRouter (react-router v7)"] --> R["Routes"]
    R --> AL["Route element=AuthLayout"]
    AL --> L1["/login -> LoginView customer"]
    AL --> L2["/staff/login & /admin/login -> LoginView staff"]
    AL --> L3["/register -> RegisterView"]
    AL --> L4["/forgot-password -> ForgotPasswordView"]

    R --> SL["Route path=/staff/* & /admin/* -> RequireStaffAuth + PermissionsProvider + WorkspaceView"]
    SL --> ST1["/staff/:tab (useParams)"]

    R --> PL["Route element=PublicLayout (+ FloatingChatWidget)"]
    PL --> P1["/ -> LandingView"]
    PL --> P2["/products & /products/:id -> ProductsView (useParams)"]
    PL --> P3["/combos -> CombosView"]
    PL --> P4["/cart -> CartView"]
    PL --> P5["/checkout -> CheckoutView"]
    PL --> P6["/order-confirmed -> OrderConfirmedView"]
    PL --> P7["/orders & /my-orders -> RequireCustomerAuth + MyOrdersView"]
    PL --> P8["/profile -> RequireCustomerAuth + ProfileView"]
    R --> FB["* -> Navigate to / replace"]
```

### 4.2 Pipeline Chatbot AI Proxy + n8n RAG PGVector + Phòng Thủ `/security-hunt`
```mermaid
sequenceDiagram
    autonumber
    participant UI as FloatingChatWidget (Plain-Text Only)
    participant API as ChatbotController (/api/chatbot/messages)
    participant N8N as n8n Chatbot Workflow
    participant PG as PGVector (Internal Network Only)
    participant LLM as Google Gemini (GEMINI_MODEL)
    participant DB as GearGo PostgreSQL

    UI->>API: POST { sessionId, message }
    Note over API: 1. Rate Limit 20/min + 1 In-Flight/session (SEC-08)<br/>2. Unicode NFKC + Strip U+E0000-E007F/ZW/Bidi (SEC-01)<br/>3. Regex Pre-Guardrail (LLM01) + Length <= 1000<br/>4. Zero DB Tx open during outbound HTTP
    API->>N8N: POST N8n:ChatWebhookUrl (X-N8N-API-KEY, Timeout 20s)
    N8N->>PG: Similarity Search (GEMINI_EMBEDDING_MODEL)<br/>Admin-Trusted Corpus ONLY (SEC-03, SEC-04)
    PG-->>N8N: Top-K Chunks
    Note over N8N: Context Sanitizer Code Node:<br/>Strip [INST]/System:/HTML/Markdown-Img<br/>Wrap strictly in XML &lt;context&gt;
    N8N->>LLM: System Prompt (No Secrets, Inert Data Rule)<br/>+ Window Memory(sessionId) + &lt;context&gt; + &lt;user_query&gt;
    LLM-->>N8N: Structured JSON { reply, quickReplies, productIds }
    N8N-->>API: JSON Response
    Note over API: Output Sanitizer: Strip ![...](...) & HTML tags (SEC-02)<br/>Drop raw sources/metadata (SEC-05)
    API->>DB: Allowlist Query SanPhams (DangKinhDoanh) IN productIds
    DB-->>API: Real ChatProductCardDto[]
    API-->>UI: 200 OK { reply, quickReplies, products, fallback }
```

---

## 5. Chi Tiết Từng Task (Chuẩn Đầy Đủ Mục 2B `/dev-core plan`)

---

### TASK-01 `[P0]` — Vá Lỗi Ảnh Sản Phẩm & Thuộc Tính `hinh_anh` Danh Mục
- **Branch:** `feature/task-01-category-image-and-product-img-fix` | **Phụ thuộc:** Không | **Thẻ bảo mật:** `[Sec: Upload-BFLA, MIME-Nosniff, URL-Allowlist, XSS, Path-Traversal]`

#### 1. File Checklist (Chi tiết từng file & thành phần sửa)
| Thao tác | Đường dẫn file | Thành phần & thay đổi cụ thể |
|---|---|---|
| `[CREATE]` | `backend/Helpers/ImageUrlValidator.cs` | Pure helper `TryNormalizeAndValidate(string? raw, out string? normalized, out string error)` — allowlist `/images/...`, `/uploads/...`, `https://` public; chặn `javascript:`, `data:`, `file:`, `..`, loopback/link-local/private IP (`127.0.0.1`, `169.254.x.x`, `10.x`, `192.168.x`, `::1`, `localhost`). |
| `[MODIFY]` | `backend/Models/Entities/DanhMucSanPham.cs` | Thêm `[Column("hinh_anh")] [MaxLength(500)] public string? HinhAnh { get; set; }`. |
| `[CREATE]` | `backend/Migrations/<TS>_AddHinhAnhToDanhMucSanPham.cs` | Tạo bằng `dotnet ef migrations add AddHinhAnhToDanhMucSanPham` (cột `hinh_anh` nullable `varchar(500)` trên `DANH_MUC_SAN_PHAM`). |
| `[MODIFY]` | `backend/Models/DTOs/DanhMuc/DanhMucResponse.cs` | Thêm `public string? HinhAnh { get; set; }`. |
| `[MODIFY]` | `backend/Models/DTOs/Admin/AdminDTOs.cs` | Thêm `[MaxLength(500)] public string? HinhAnh { get; set; }` vào `TaoDanhMucRequest` & `CapNhatDanhMucRequest`. |
| `[MODIFY]` | `backend/Services/Implements/NoiDung/DanhMucService.cs` | Map `HinhAnh = d.HinhAnh` trong `LayCayDanhMucAsync()` và `LayChiTietAsync(long id)`. |
| `[MODIFY]` | `backend/Services/Implements/NoiDung/AdminDanhMucService.cs` | Gọi `ImageUrlValidator.TryNormalizeAndValidate(req.HinhAnh, ...)` trong `TaoMoiAsync` và `CapNhatAsync` (sai → ném `DuLieuKhongHopLeException("HINH_ANH_KHONG_HOP_LE", ...)`), gán `danhMuc.HinhAnh`. |
| `[MODIFY]` | `backend/Controllers/Common/TepTinController.cs` | Thêm `"categories"` vào `ThuMucHopLe`; inject `IAuthorizationService`; nếu `safeFolder == "categories"` gọi `AuthorizeAsync(User, "DanhMuc_Quan")`, fail → `Forbid()` (`403`, `SEC-06`). |
| `[MODIFY]` | `backend/Program.cs` | Cấu hình `app.UseStaticFiles(new StaticFileOptions { OnPrepareResponse = ... })` chèn `X-Content-Type-Options: nosniff` khi `Path.StartsWithSegments("/uploads")` (`SEC-07`). |
| `[MODIFY]` | `backend/Data/Seeders/DanhMucSanPhamSeeder.cs` | Gán ảnh mặc định `/images/categories/{tent,sleeping,cooking,lantern,backpack,combo}.jpg` và `/images/products/ecoflow-river-2.jpg` cho 8 danh mục seed; backfill danh mục đang `HinhAnh == null` khi DB đã tồn tại. |
| `[MODIFY]` | `backend/Data/Seeders/Tables/DanhMucSanPhamTableSeeder.cs` | Sửa dòng 39, 40, 89: `"frontend/public/images/products/ecoflow-river-2.jpg"` → `"/images/products/ecoflow-river-2.jpg"`, `"frontend/public/images/categories/combo.jpg"` → `"/images/categories/combo.jpg"`; thêm logic auto-patch mọi bản ghi `HinhAnhSanPhams` còn prefix `frontend/public/` trong DB cũ. |
| `[MODIFY]` | `backend/Data/Seeders/DonThueNghiepVuSeeder.cs` | Thay URL domain giả `"https://storage.geargo.vn/reviews/tent_camp.jpg"` (dòng 240) bằng `"/images/categories/tent.jpg"`. |
| `[MODIFY]` | `frontend/src/types/product.ts` | Thêm `image?: string` vào `Category`. |
| `[MODIFY]` | `frontend/src/services/api/catalogApi.ts` | Bổ sung `hinhAnh?: string | null` vào payload `createCategory` / `updateCategory` và response type; thêm helper `uploadCategoryImage(file)` gọi `POST /api/tep-tin/upload?thuMuc=categories`. |
| `[MODIFY]` | `frontend/src/services/mappers/catalogEquipmentMapper.ts` | Map `image: resolveImageUrl(dto.hinhAnh)` trong mapper danh mục. |
| `[MODIFY]` | `frontend/src/utils/formatters.ts` & `frontend/src/services/apiClient.ts` | Đảm bảo `resolveImageUrl` giữ nguyên `/images/...`, gắn API origin cho `/uploads/...`, loại bỏ `javascript:`/`data:` trước khi trả ra `<img src>`. |
| `[MODIFY]` | `frontend/src/data/initialCategories.ts` | Bổ sung trường `image: "/images/categories/..."` cho dữ liệu mock fallback. |
| `[MODIFY]` | `frontend/src/modules/catalog/forms/CategoryForm.tsx` | Thêm trường **Hình ảnh danh mục**: hỗ trợ **2 chế độ** (nút Upload file ảnh gọi `uploadCategoryImage` + ô dán URL), xem trước thumbnail (`preview`), nút xóa ảnh, hiển thị lỗi validate. |
| `[MODIFY]` | `frontend/src/modules/catalog/CategoriesTab.tsx` | Hiển thị cột thumbnail ảnh danh mục (fallback icon/placeholder khi rỗng) và truyền `image` khi mở form sửa. |
| `[MODIFY]` | `frontend/src/modules/marketing/landing/LandingCategoriesFeatured.tsx` | Ưu tiên `cat.image` từ DB; chỉ fallback sang `resolveCategoryVisual(cat.name)` nếu `cat.image` rỗng. |
| `[CREATE]` | `backend/test/GearGo.Tests/ImageUrlValidatorTests.cs` | Unit test Pure Core cho `ImageUrlValidator`. |
| `[CREATE]` | `tests/playwright/backend/phan_he_06_san_pham_thiet_bi_bao_tri/phan_he_06_category_image.spec.ts` | Playwright API + Security Smoke (`SEC-06`, `SEC-07`, SVG/fake magic bytes, XSS URL, kiểm tra `SP-SAC-001` & `SP-COMBO-001`). |
| `[CREATE]` | `tests/playwright/frontend/phan_he_06_san_pham_thiet_bi_bao_tri/category_and_product_images.spec.ts` | Playwright E2E + Video UI (`naturalWidth > 0` trên `/products` & `/`, Admin upload/URL → F5 bền vững). |

#### 2. Contract DTO / API
- **`POST /api/admin/danh-muc` & `PUT /api/admin/danh-muc/{id}`** (yêu cầu quyền `DanhMuc_Quan`):
  | Trường | Kiểu | Validation & Nguồn |
  |---|---|---|
  | `tenDanhMuc` | `string` | Bắt buộc, trim, không trùng trong cùng `maDanhMucCha`. |
  | `maDanhMucCha` | `long?` | Tùy chọn, không vòng lặp. |
  | `moTa` | `string?` | Tùy chọn. |
  | `thuTuHienThi` | `int` | `>= 0`. |
  | `trangThai` | `string` | Allowlist `"HienThi" \| "TamAn"`. |
  | `hinhAnh` | `string?` | Max 500 ký tự; qua `ImageUrlValidator` (`/images/...`, `/uploads/...`, hoặc `https://` public). **Client CẤM gửi** `javascript:`, `data:`, `file:`, `..`, IP nội bộ. |
  - **Mã lỗi:** `400 HINH_ANH_KHONG_HOP_LE`, `403 Forbidden`, `409 DANH_MUC_TRUNG_TEN`.
- **`POST /api/tep-tin/upload?thuMuc=categories`**:
  - Multipart `file` (`.jpg/.jpeg/.png/.webp`, `<= 5MB`, khớp 12-byte magic bytes trong `FileValidator`).
  - **Response `201`:** `{ "url": "/uploads/categories/<guid>.png", "duongDan": "/uploads/categories/<guid>.png" }`.
  - **Mã lỗi:** `400 FILE_KHONG_HOP_LE`, `401 Unauthorized`, `403 Forbidden` (khách hàng không có quyền `DanhMuc_Quan`).

#### 3. Contract Method / Hook & Giao dịch
| Method / Hook | Input → Output | Đọc/Ghi/Tx/Lock/Quyền |
|---|---|---|
| `ImageUrlValidator.TryNormalizeAndValidate` | `(string? raw)` → `(bool, string? normalized, string err)` | Pure (0 I/O, 0 DB). |
| `TepTinController.UploadHinhAnh` | `(IFormFile, thuMuc)` → `201 { url }` | `[Authorize]`; kiểm `IAuthorizationService.AuthorizeAsync(User, "DanhMuc_Quan")` khi `thuMuc == "categories"`; ghi disk theo GUID mới (không dùng tên file gốc). |
| `AdminDanhMucService.TaoMoiAsync` / `CapNhatAsync` | `(TaoDanhMucRequest / id + CapNhatDanhMucRequest)` → `DanhMucSanPham` | Validate `ImageUrlValidator` → ghi `DANH_MUC_SAN_PHAM`. |

#### 4. Trình tự code & Pitfalls
1. Viết `ImageUrlValidator.cs` + `ImageUrlValidatorTests.cs` (xanh unit test trước).
2. Thêm `HinhAnh` vào `DanhMucSanPham.cs`, chạy `dotnet ef migrations add AddHinhAnhToDanhMucSanPham` (kiểm tra file migration sinh cột `hinh_anh` nullable).
3. Cập nhật `DanhMucResponse`, `AdminDTOs`, `DanhMucService`, `AdminDanhMucService`.
4. Siết `TepTinController` (`categories` + `DanhMuc_Quan`) và `Program.cs` (`X-Content-Type-Options: nosniff`).
5. Cập nhật 3 file Seeder (bao gồm đoạn vá idempotent cho DB đang có sẵn dữ liệu `frontend/public/images/...`).
6. Cập nhật Frontend (`product.ts` → `catalogApi.ts` → mapper → `CategoryForm.tsx` → `CategoriesTab.tsx` → `LandingCategoriesFeatured.tsx`), đủ 4 trạng thái UI (`loading/empty/error/success` khi upload).
7. Chạy `dotnet test`, `npm run build`, và 2 spec Playwright API + E2E Video.
- **Pitfalls:** (a) Seeder chỉ chạy `if (!Any())` sẽ không vá được DB PostgreSQL hiện có → phải tách khối normalize đường dẫn `frontend/public/images/...` và backfill `HinhAnh == null` chạy độc lập mỗi lần startup; (b) `TepTinController` cần dùng policy name chính xác đang khai báo trong `Program.cs` (`DanhMuc_Quan`).

#### 5. Ca kiểm tra & Đóng Task
- **Unit (`xUnit`):** `ImageUrlValidatorTests` (happy + XSS/SSRF/traversal).
- **Playwright API (`phan_he_06_category_image.spec.ts`):** Admin upload PNG `201` + header `nosniff`, Customer upload `categories` → `403`, upload `.svg` / fake `.jpg` → `400`, tạo danh mục với `javascript:alert(1)` → `400`, `GET /api/san-pham` sạch prefix `frontend/public/`.
- **Playwright E2E + Video (`category_and_product_images.spec.ts`):** 100% ảnh trên `/products` có `naturalWidth > 0`, Admin upload + dán URL → F5 bền vững → `/` hiển thị ảnh mới; lưu `tests/evidence/videos/feature/YYYYMMDD_task01_category_product_images.webm`.
- **Lệnh bàn giao:** `/dev-core feature-build` → `/dev-core test-code`

---

### TASK-02 `[P0]` — Xóa Sạch Tư Vấn AI Cũ (Giữ n8n Email) & Chuyển `ThemBoDoAsync` Sang `GioThue`
- **Branch:** `refactor/task-02-remove-legacy-ai-keep-email` | **Phụ thuộc:** Không | **Thẻ bảo mật:** `[Sec: AuthZ, Stock-Atomic-Check]`

#### 1. File Checklist (Chi tiết từng file & thành phần sửa)
| Thao tác | Đường dẫn file | Thành phần & thay đổi cụ thể |
|---|---|---|
| `[DELETE]` | `backend/Configuration/TuVanOptions.cs` | Xóa options AI cũ. |
| `[DELETE]` | `backend/Controllers/Catalog/TuVanController.cs` | Xóa toàn bộ `/api/tu-van/*`. |
| `[DELETE]` | `backend/Integrations/AI/*` | Xóa `IAIProvider`, `GeminiProvider`, `N8nAIProvider`, v.v. (**KHÔNG** đụng `Integrations/Notifications` & `Integrations/Payments`). |
| `[DELETE]` | `backend/Models/DTOs/TuVan/*` | Xóa toàn bộ DTO tư vấn AI cũ. |
| `[DELETE]` | `backend/Services/Interfaces/NoiDung/{ITuVanAIService,IGoiYBoDoService}.cs` | Xóa interface AI cũ. |
| `[DELETE]` | `backend/Services/Implements/NoiDung/{TuVanAIService,TuVanAIService.GioHang,GoiYBoDoService}.cs` | Xóa service AI cũ sau khi di chuyển logic thêm bộ đồ sang `GioThueService`. |
| `[DELETE]` | `backend/test/GearGo.Tests/TuVanAITests.cs` | Xóa unit test AI cũ. |
| `[DELETE]` | `integrations/n8n/workflow_tu_van_thiet_bi_gemini.json`, `workflow_faq_ngan_gemini.json` | Xóa 2 workflow AI cũ (**GIỮ** `workflow_gui_email.json`, `geargo-smtp.json`). |
| `[DELETE]` | `frontend/src/services/api/aiAdvisorApi.ts`, `frontend/src/modules/marketing/{AIAdvisorView.tsx,AIAdvisorResultPanel.tsx,aiAdvisorPresets.ts}`, `frontend/src/modules/marketing/ai/*` | Xóa toàn bộ API/UI/helper Tư vấn AI cũ. |
| `[MODIFY]` | `backend/Models/DTOs/Giothue/GioThueRequest.cs` | Thêm `ThemBoDoRequest` (`CacDong`, `GioNhan?`, `GioTra?`, `XuLyXungDotLich?`) & `DongThemBoDoRequest` (`MaSanPham`, `SoLuong >= 1`). |
| `[MODIFY]` | `backend/Services/Interfaces/DonThue/IGioThueService.cs` | Thêm `Task<GioThueResponse> ThemBoDoAsync(long maTaiKhoan, ThemBoDoRequest req, CancellationToken ct = default)`. |
| `[MODIFY]` | `backend/Services/Implements/DonThue/GioThueService.cs` | Cài đặt `ThemBoDoAsync` (di chuyển từ `TuVanAIService.GioHang.cs`): kiểm tra toàn bộ tồn kho qua `IKhaDungService.LayKhaDungNhieuAsync` trước khi thêm, đồng bộ lịch nhận/trả (`ThayThe` / `GiuHienTai` / ném `409 NGAY_GIO_KHAC_GIO_HIEN_TAI`), trả về `LayGioAsync`. |
| `[MODIFY]` | `backend/Controllers/Order/GioThueController.cs` | Thêm `[HttpPost("them-bo-do")] public async Task<IActionResult> ThemBoDo([FromBody] ThemBoDoRequest req, CancellationToken ct)`. |
| `[MODIFY]` | `backend/Program.cs` | Gỡ DI `TuVanOptions`, `IAIProvider`, `ITuVanAIService`, `IGoiYBoDoService` (**giữ nguyên** `EmailNotificationAdapter` & `N8nOptions` cho email). |
| `[MODIFY]` | `backend/appsettings.json`, `.env.example`, `integrations/n8n/docker-compose.n8n.yml` | Xóa biến `TuVan:*` / `Gemini:*` cũ; giữ nguyên phần cấu hình Email n8n. |
| `[MODIFY]` | `frontend/src/services/api/index.ts` | Gỡ export `aiAdvisorApi`. |
| `[MODIFY]` | `backend/test/GearGo.Tests/PhanHeUseCases/PhanHe2_TraCuuTuVanAITests.cs`, `TestHelpers.cs`, `PhanHe3_DatThueGioThueTests.cs` | Gỡ test gọi `ITuVanAIService`; thêm unit test `GioThueService.ThemBoDoAsync`; xác nhận `DanhGiaThongBaoTests` vẫn pass. |
| `[MODIFY]` | `tests/playwright/backend/phan_he_02_tu_van_danh_muc_gio_thue/{phan_he_02,phan_he_02_deep}.spec.ts` | Đổi test `/api/tu-van/*` → kiểm `/api/tu-van/bo-do` trả `404` và test đầy đủ `POST /api/gio-thue/them-bo-do`. |

#### 2. Contract DTO / API — `POST /api/gio-thue/them-bo-do`
| Trường | Kiểu | Validation & Nguồn |
|---|---|---|
| `cacDong` | `DongThemBoDoRequest[]` | Bắt buộc, `Count >= 1`, tối đa `50` dòng; mỗi dòng `maSanPham > 0`, `soLuong >= 1 && <= 99`. |
| `gioNhan` | `DateTime?` | Tùy chọn; nếu có phải đi cặp với `gioTra > gioNhan`. |
| `gioTra` | `DateTime?` | Tùy chọn; nếu có phải sau `gioNhan`. |
| `xuLyXungDotLich` | `string?` | Allowlist `null \| "ThayThe" \| "GiuHienTai"`. |
| *(Cấm client gửi)* | `maKhachHang`, `giaThue`, `tienCoc` | **Bắt buộc lấy từ JWT `MaTaiKhoanHienTai` & bảng `SanPham`**. |

- **JSON Request mẫu:**
  ```json
  { "cacDong": [{ "maSanPham": 1, "soLuong": 2 }, { "maSanPham": 3, "soLuong": 1 }], "gioNhan": "2026-12-25T08:00:00Z", "gioTra": "2026-12-27T08:00:00Z", "xuLyXungDotLich": null }
  ```
- **Response:** `200 OK` (`GioThueResponse`), `400 DAU_VAO_KHONG_HOP_LE` / `THOI_GIAN_SAI`, `401 Unauthorized`, `409 BO_DO_KHONG_CON_PHU_HOP`, `409 NGAY_GIO_KHAC_GIO_HIEN_TAI`.

#### 3. Contract Method & Giao dịch
| Method | Input → Output | Đọc/Ghi/Tx/Lock/Quyền |
|---|---|---|
| `GioThueService.ThemBoDoAsync` | `(long maTaiKhoan, ThemBoDoRequest)` → `GioThueResponse` | `[Authorize(Roles="KhachHang,NhanVien,QuanTriVien")]`; đọc `GioThues` + `IKhaDungService.LayKhaDungNhieuAsync` (check toàn bộ `cacDong` cộng dồn `existingItem.SoLuong` trước khi `Add`/`SaveChangesAsync` — 0 thêm dở dang). |

#### 4. Trình tự code & Pitfalls
1. Thêm `ThemBoDoRequest` + `DongThemBoDoRequest` vào `GioThueRequest.cs`.
2. Cài đặt `ThemBoDoAsync` trong `GioThueService.cs` + `IGioThueService.cs` + endpoint `[HttpPost("them-bo-do")]` ở `GioThueController.cs`.
3. Xóa toàn bộ file AI cũ ở Backend, n8n (giữ Email), Frontend.
4. Dọn `Program.cs`, `appsettings.json`, `.env.example`, `api/index.ts`.
5. Cập nhật xUnit tests (`PhanHe2`, `PhanHe3`, `TestHelpers`) + Playwright `backend/phan_he_02*`.
6. Chạy `dotnet build`, `dotnet test`, `git grep` kiểm 0 tham chiếu chết tới `TuVanAI` / `IAIProvider`.
- **Pitfalls:** (a) Gộp trùng `maSanPham` trong `cacDong` trước khi tính `tongCan` (nếu client gửi 2 dòng trùng `maSanPham`, phải cộng dồn số lượng để không vượt tồn kho); (b) Giữ nguyên `EmailNotificationAdapter` trong `Program.cs`.

#### 5. Ca kiểm tra & Đóng Task
- **xUnit:** `ThemBoDoAsync` happy, trùng `maSanPham` vượt tồn → `409`, 1 món hết hàng → `409` & giỏ giữ nguyên (0 thêm dở dang), xung đột lịch `409` + `ThayThe` + `GiuHienTai`, `DanhGiaThongBaoTests` pass.
- **Playwright API (`backend/phan_he_02*.spec.ts`):** `/api/tu-van/bo-do` → `404`, `/api/gio-thue/them-bo-do` guest `401`, customer `200`, conflict `409`, negative qty `400`.
- **Lệnh bàn giao:** `/dev-core refactor` → `/dev-core test-code`

---

### TASK-03 `[P0]` — Refactor Triệt Để Frontend Routing Sang `react-router` v7
- **Branch:** `refactor/task-03-react-router-v7` | **Phụ thuộc:** `TASK-02` | **Thẻ bảo mật:** `[Sec: Route-Guard]`

#### 1. File Checklist (Liệt kê đủ 100% file cốt lõi & caller điều hướng)
| Thao tác | Đường dẫn file | Thành phần & thay đổi cụ thể |
|---|---|---|
| `[MODIFY]` | `frontend/package.json` | Gỡ `react-router-dom`, cài `react-router@^7` (Declarative Mode). |
| `[DELETE]` | `frontend/src/routes/routeMap.ts`, `frontend/src/views/CustomerPortal.tsx` | Xóa bảng ánh xạ thủ công & wrapper cũ. |
| `[MODIFY]` | `frontend/src/main.tsx` | Import `BrowserRouter` từ `"react-router"`, bọc `<App />`. |
| `[MODIFY]` | `frontend/src/App.tsx` | Gọn sạch, render `<AppProvider><AppRouterView /></AppProvider>`. |
| `[MODIFY]` | `frontend/src/routes/AppRouterView.tsx` | Thay toàn bộ switch `page` bằng `<Routes>/<Route>/<Outlet>/<Navigate>`, thêm 2 guard nội bộ `RequireCustomerAuth` & `RequireStaffAuth` (có xử lý `authLoading`), xóa `/ai-advisor`, thêm `/combos`. |
| `[MODIFY]` | `frontend/src/context/AppContext.tsx`, `hooks/useAppStoreState.ts`, `hooks/useAppEffects.ts`, `hooks/useAppProviderValue.ts` | Xóa `page`, `setPage`, `pageRef` và hiệu ứng đồng bộ URL thủ công; bỏ import `routeMap`. |
| `[MODIFY]` | `frontend/src/hooks/bootstrap/{types.ts,useBootstrapCoreLoaders.ts}`, `frontend/src/hooks/useAuthActions.ts`, `frontend/src/hooks/auth/{useProfilePasswordActions.ts,useResetDemoAction.ts}` | Thay tham số `setPage(...)` bằng `useNavigate()` (hoặc callback `navigate(path, { replace: true })` truyền từ provider trong `<BrowserRouter>`). |
| `[MODIFY]` | `frontend/src/layouts/{AuthLayout.tsx,PublicLayout.tsx}`, `frontend/src/layouts/components/{PublicHeader.tsx,PublicFooter.tsx,DashboardTopbar.tsx}` | Dùng `<Outlet />`, `<NavLink>`, `useNavigate()`; đổi nhãn navbar & footer `Tư vấn AI` → `Combo` (`/combos`). |
| `[MODIFY]` | `frontend/src/views/WorkspaceView.tsx` | Đọc tab từ `useParams<{ tab?: string }>()` và chuyển tab qua `navigate("/staff/" + tab)`. |
| `[MODIFY]` | `frontend/src/modules/auth/auth/{LoginView.tsx,RegisterView.tsx}`, `frontend/src/modules/auth/auth/forgot/useForgotPassword.ts` | Thay `setPage("login"\|"register"\|"forgot-password"\|"staff-login")` → `navigate("/login"\|"/register"\|...)` / `<Link>`. |
| `[MODIFY]` | `frontend/src/modules/catalog/products/{ProductDetailView.tsx,useProductsCatalog.ts}` | `ProductDetailView` đọc `useParams<{ id: string }>()` + nút quay lại `navigate("/products")`; `useProductsCatalog` đổi `app.setPage("cart")` → `navigate("/cart")`. |
| `[MODIFY]` | `frontend/src/modules/marketing/landing/{LandingCategoriesFeatured.tsx,LandingHeroBooking.tsx}` | Thay `app.setPage("products")` → `navigate("/products")`, `app.setPage("ai-advisor")` → `navigate("/combos")`. |
| `[MODIFY]` | `frontend/src/modules/orders/{CartView.tsx,CheckoutView.tsx,MyOrdersView.tsx,OrderConfirmedView.tsx}`, `frontend/src/modules/orders/cart/{useCartFlow.ts,useCheckoutFlow.ts}` | Thay toàn bộ `app.setPage("products"\|"login"\|"cart"\|"checkout"\|"order-confirmed"\|"my-orders"\|"profile")` → `navigate(...)`. *(Giữ nguyên `paging.setPage` trong `MyOrdersView.tsx`.)* |
| `[MODIFY]` | `frontend/test/{mobileDrawer.test.tsx,phanHe1To5.test.tsx,phanHe6To10.test.tsx}` | Đổi import sang `MemoryRouter` từ `"react-router"`, xóa mock `setPage`. |
| `[CREATE]` | `tests/playwright/frontend/routing_react_router_v7.spec.ts` | Playwright E2E + Video UI cho toàn bộ cây route & Route Guards. |

#### 2. Contract Guard & State Transitions
| Guard / Component | Điều kiện | Hành vi |
|---|---|---|
| `RequireCustomerAuth` | `authLoading === true` → render spinner; `!currentUser` → `<Navigate to="/login" state={{ from: location }} replace />`; ngược lại → `<Outlet />`. | Bảo vệ `/orders`, `/my-orders`, `/profile`. |
| `RequireStaffAuth` | `authLoading === true` → render spinner; `!currentUser \|\| currentUser.role === "customer"` → `<Navigate to="/staff/login" replace />`; ngược lại → `<PermissionsProvider><Outlet /></PermissionsProvider>`. | Bảo vệ `/staff/*`, `/admin/*`. |
| Fallback `*` | Mọi URL không khớp (bao gồm `/ai-advisor`) | `<Navigate to="/" replace />`. |

#### 3. Trình tự code & Pitfalls
1. Chạy `npm uninstall react-router-dom && npm install react-router@^7` trong `frontend/`.
2. Xóa `routeMap.ts` và `CustomerPortal.tsx`.
3. Gỡ `page`/`setPage` khỏi `AppContext`, `useAppStoreState`, `useAppEffects`, `useAppProviderValue` và các auth/bootstrap hooks (nhận `useNavigate()` vì `AppProvider` nằm trong `<BrowserRouter>`).
4. Viết lại `AppRouterView.tsx`, `PublicLayout.tsx`, `AuthLayout.tsx`, `PublicHeader.tsx`, `PublicFooter.tsx`, `DashboardTopbar.tsx`, `WorkspaceView.tsx`.
5. Cập nhật lần lượt 14 file module callers (`auth`, `catalog`, `marketing/landing`, `orders`).
6. Cập nhật 3 file Vitest (`MemoryRouter`) → chạy `npm run build && npm test`.
7. Viết & chạy `routing_react_router_v7.spec.ts` (Playwright + Video).
- **Pitfalls:** (a) **TUYỆT ĐỐI KHÔNG** sửa nhầm `paging.setPage` / `rowsPaging.setPage` / `vm.setPage` của `usePagination` và `useAuditLogTab`; (b) Khi F5 trực tiếp `/orders` hoặc `/staff/categories`, `authLoading` đang `true` lúc đầu → Guard bắt buộc đợi `authLoading === false` rồi mới redirect để không đá nhầm user đã đăng nhập.

#### 4. Ca kiểm tra & Đóng Task
- **Build & Vitest:** `npm run build && npm test` xanh 100%; `git grep "react-router-dom\|routeMap\|CustomerPortal"` = 0.
- **Playwright E2E + Video (`routing_react_router_v7.spec.ts`):** Điều hướng + F5 bền vững trên `/`, `/products`, `/products/:id`, `/combos`, `/orders` (chưa login → `/login`, đã login F5 giữ nguyên `/orders`), `/staff/categories` (khách thường → `/staff/login`, staff F5 giữ nguyên), `/ai-advisor` → `/`; 0 Console error; lưu `tests/evidence/videos/refactor/YYYYMMDD_task03_react_router_v7.webm`.
- **Lệnh bàn giao:** `/dev-core refactor` → `/dev-core test-code`

---

### TASK-04 `[P0]` — Màn Hình Combo (`/combos`) 2 Khối
- **Branch:** `feature/task-04-combos-page` | **Phụ thuộc:** `TASK-01`, `TASK-02`, `TASK-03` | **Thẻ bảo mật:** `[Sec: Auth-Check, Stock-Invariant]`

#### 1. File Checklist (Chi tiết từng file & thành phần sửa)
| Thao tác | Đường dẫn file | Thành phần & thay đổi cụ thể |
|---|---|---|
| `[CREATE]` | `frontend/src/modules/combos/comboPresets.ts` | Pure Core (0 I/O): định nghĩa 3–4 `PresetCombo` (Cặp đôi cuối tuần, Gia đình 4 người, Trekking gọn nhẹ, Glamping chill), hàm `matchProductsForPreset(preset, products)` dùng từ khóa chuẩn hóa tiếng Việt không dấu (khớp cả `"Lều & Bạt dã ngoại"`, `"Bàn ghế & Đèn cắm trại"`, `"Bếp & Dụng cụ nấu nướng"`, `"Túi ngủ & Đệm hơi"`, `"Phụ kiện & Năng lượng"`), và `calculateComboTotals(items, days)`. |
| `[MODIFY]` | `frontend/src/services/api/cartApi.ts` | Thêm `themBoDoVaoGio(payload: ThemBoDoRequest)` gọi `POST /api/gio-thue/them-bo-do`. |
| `[CREATE]` | `frontend/src/modules/combos/useCombosPage.ts` | Adapter/Hook: quản lý state machine `ComboPageStatus` (`"browsing" \| "customizing" \| "submitting" \| "conflict" \| "added"`), chọn preset, tăng/giảm/xóa/thêm món từ kho thật, kiểm tra đăng nhập trước khi gọi `themBoDoVaoGio`, xử lý `409 NGAY_GIO_KHAC_GIO_HIEN_TAI` (`ThayThe` / `GiuHienTai`) & `409 BO_DO_KHONG_CON_PHU_HOP`. |
| `[CREATE]` | `frontend/src/modules/combos/CombosView.tsx` | UI trang `/combos`: **Khối 1** (Gói Combo trọn gói từ kho — lọc theo danh mục Combo + ảnh thật + nút Xem chi tiết / + Thuê ngay) và **Khối 2** (Bộ Combo mẫu tùy chỉnh theo chuyến đi — chọn preset mở `ComboCustomizerPanel`). Đủ 4 trạng thái `loading/empty/error/success`. |
| `[CREATE]` | `frontend/src/modules/combos/ComboCustomizerPanel.tsx` | UI bảng tùy chỉnh món trong preset: chỉnh số lượng `+/-`, xóa món, chọn thêm món từ kho, chọn ngày nhận/trả, hiển thị tổng tiền thuê + tiền cọc theo ngày, nút **"Thêm cả combo vào giỏ"**, modal xử lý xung đột lịch `409` & modal yêu cầu đăng nhập cho khách vãng lai. |
| `[MODIFY]` | `frontend/src/modules/marketing/landing/LandingHeroBooking.tsx` | Đổi nhãn nút phụ từ `"Tư vấn AI"` sang `"Xem Combo"` trỏ `/combos`. |
| `[CREATE]` | `frontend/test/comboPresets.test.ts` | Vitest Pure Core test matching danh mục PostgreSQL thật & tính tiền thuê/cọc. |
| `[MODIFY]` | `tests/playwright/frontend/phan_he_02_tu_van_danh_muc_gio_thue/{phan_he_02,phan_he_02_deep}.spec.ts` | Cập nhật toàn bộ spec PH2 sang luồng `/combos` (2 khối + thêm cả combo vào giỏ + xung đột lịch 409). |

#### 2. Contract Hook & Giao dịch
| Method / Hook | Input → Output | Đọc/Ghi/Quyền |
|---|---|---|
| `matchProductsForPreset` | `(preset, Product[])` → `ComboDraftItem[]` | Pure; chỉ chọn sản phẩm `available > 0` & đang kinh doanh. |
| `calculateComboTotals` | `(ComboDraftItem[], days: number)` → `{ rental, deposit, initialTotal }` | Pure; đảm bảo `days >= 1`, `qty >= 1`. |
| `useCombosPage.submitComboToCart` | `(xuLyXungDotLich?)` → `void` | Nếu `!currentUser` → mở modal đăng nhập (không gọi API); gọi `cartApi.themBoDoVaoGio` → refresh giỏ hàng. |

#### 3. Trình tự code & Pitfalls
1. Viết `comboPresets.ts` + `comboPresets.test.ts` (xanh unit test trước).
2. Thêm `themBoDoVaoGio` vào `cartApi.ts`.
3. Viết `useCombosPage.ts` với discriminated state machine rõ ràng.
4. Viết `ComboCustomizerPanel.tsx` và `CombosView.tsx` (mỗi file `≤ 250 dòng`, gắn semantic `aria-label` / `role` cho Playwright).
5. Cập nhật `LandingHeroBooking.tsx` và nối route `/combos` trong `AppRouterView.tsx`.
6. Cập nhật & chạy Playwright `frontend/phan_he_02*.spec.ts` + ghi Video UI.
- **Pitfalls:** (a) Tên danh mục PostgreSQL (`"Lều & Bạt dã ngoại"`) khác tên mock (`"Lều trại"`) → bắt buộc chuẩn hóa lowercase + bỏ dấu + match theo mảng keyword; (b) Chặn double-click nút **"Thêm cả combo vào giỏ"** khi `status === "submitting"`.

#### 4. Ca kiểm tra & Đóng Task
- **Vitest (`comboPresets.test.ts`):** Khớp đủ 3 preset trên bộ danh mục PostgreSQL thật, tính tiền 1 ngày / 3 ngày, kho rỗng trả mảng rỗng an toàn.
- **Playwright E2E + Video (`frontend/phan_he_02*.spec.ts`):** Khối 1 ảnh thật `naturalWidth > 0`, Khối 2 chọn preset → chỉnh số lượng → khách vãng lai mở modal login → khách đã login thêm cả combo vào `/cart` + test nhánh `409` `ThayThe`/`GiuHienTai`; lưu `tests/evidence/videos/feature/YYYYMMDD_task04_combos_page.webm`.
- **Lệnh bàn giao:** `/dev-core feature-build` → `/dev-core test-code`

---

### TASK-05 `[P1]` — Chatbot AI Backend Proxy + n8n 2-Workflow RAG (PGVector + Gemini Động + `/security-hunt`)
- **Branch:** `feature/task-05-chatbot-proxy-and-n8n-rag` | **Phụ thuộc:** `TASK-02` | **Thẻ bảo mật:** `[Sec: OWASP-LLM01, LLM02, LLM05, LLM06, LLM07, LLM08, ASI06, Secrets]`

#### 1. File Checklist (Chi tiết từng file & thành phần sửa)
| Thao tác | Đường dẫn file | Thành phần & thay đổi cụ thể |
|---|---|---|
| `[CREATE]` | `backend/Helpers/PromptInjectionGuard.cs` | Pure Core (0 I/O): `SanitizeInput(string raw)` (NFKC + strip `U+E0000–U+E007F`, zero-width, bidi, control chars `SEC-01`), `IsSuspiciousInjection(string normalized)` (regex đa ngôn ngữ chặn role-override/delimiter injection), `SanitizeOutput(string rawReply)` (strip `![...](...)`, thẻ HTML `<...>`, URL ngoài allowlist `SEC-02`). |
| `[CREATE]` | `backend/Configuration/ChatbotOptions.cs` | Options map từ `Chatbot:*` (`ChatWebhookUrl`, `ApiKey`, `TimeoutSeconds = 20`, `MaxMessageLength = 1000`, `MaxRequestsPerMinute = 20`, `MaxProductCards = 4`). |
| `[CREATE]` | `backend/Models/DTOs/Chatbot/ChatbotDTOs.cs` | `ChatMessageRequest` (`SessionId`, `Message`), `ChatMessageResponse` (`Reply`, `QuickReplies`, `Products`, `Fallback`), `ChatProductCardDto` (`MaSanPham`, `TenSanPham`, `GiaThueNgay`, `TienCoc`, `HinhAnh`, `DuongDan`), `N8nChatResponseDto` (nội bộ). |
| `[CREATE]` | `backend/Services/Interfaces/NoiDung/IChatbotProxyService.cs` | `Task<ChatMessageResponse> GuiTinNhanAsync(ChatMessageRequest req, string actorKey, CancellationToken ct = default)`. |
| `[CREATE]` | `backend/Services/Implements/NoiDung/ChatbotProxyService.cs` | Pipeline: validate `SessionId` & length → rate limit `20/min` + semaphore `1 in-flight/sessionId` (`SEC-08`) → `PromptInjectionGuard` → gọi HTTP `HttpClient` tới `N8n:ChatWebhookUrl` (`Timeout = 20s`, **0 DB tx mở**) → `SanitizeOutput` + bỏ hoàn toàn `sources` (`SEC-05`) → query allowlist `SanPhams` (`DangKinhDoanh`) từ DB dựng `ChatProductCardDto[]` (tối đa 4) → fallback an toàn nếu n8n lỗi/timeout. |
| `[CREATE]` | `backend/Controllers/Common/ChatbotController.cs` | `[Route("api/chatbot")]`, `[AllowAnonymous]`, `[HttpPost("messages")]` — lấy `actorKey` từ JWT `MaTaiKhoan` (nếu có) hoặc `HttpContext.Connection.RemoteIpAddress`. |
| `[MODIFY]` | `backend/Program.cs`, `backend/appsettings.json`, `.env.example` | Đăng ký `ChatbotOptions`, `AddHttpClient<IChatbotProxyService, ChatbotProxyService>()`, thêm biến `CHATBOT_WEBHOOK_URL`, `CHATBOT_N8N_API_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_EMBEDDING_MODEL`, `PGVECTOR_PASSWORD`. |
| `[MODIFY]` | `integrations/n8n/docker-compose.n8n.yml` | Thêm service `pgvector` (`image: pgvector/pgvector:pg16`, **0 `ports:` ra host** `SEC-04`, biến `POSTGRES_PASSWORD=${PGVECTOR_PASSWORD}`), truyền `GEMINI_MODEL` & `GEMINI_EMBEDDING_MODEL` vào container `n8n`. |
| `[CREATE]` | `integrations/n8n/knowledge/geargo_faq_chinh_sach.md` | Tài liệu FAQ chính thức (cách thuê, cọc, hủy đơn, giao nhận, đổi trả) do Admin quản lý. |
| `[CREATE]` | `integrations/n8n/workflow_rag_ingest_geargo.json` | Workflow Ingest RAG: chỉ đọc 4 nguồn Admin-trusted (`SanPham` Đang kinh doanh, `DanhMucSanPham` Hiển thị, `ChinhSach` Hiện hành, `geargo_faq_chinh_sach.md` — **CẤM `DanhGia`** `SEC-03`), Code Node sanitize chunk → Gemini Embeddings (`$env.GEMINI_EMBEDDING_MODEL`) → upsert PGVector. |
| `[CREATE]` | `integrations/n8n/workflow_chatbot_rag_gemini.json` | Workflow Chat: Webhook xác thực `X-N8N-API-KEY` → Input Guardrail → PGVector Retrieve Top-K → Context Sanitizer bọc XML `<context>` → Gemini Chat (`$env.GEMINI_MODEL`, `maxOutputTokens`) + Window Buffer Memory (`sessionId`) + System Prompt không chứa secret/URL/table (`SEC-05`) → trả JSON `{ reply, quickReplies, productIds }`. |
| `[CREATE]` | `backend/test/GearGo.Tests/{PromptInjectionGuardTests,ChatbotProxyTests}.cs` | Unit test Pure Core + Proxy (mock `HttpMessageHandler` + InMemory DB). |
| `[CREATE]` | `tests/playwright/backend/chatbot_security_smoke.spec.ts` | Playwright API Security Smoke (Run-Twice Gate, Unicode smuggling, rate-limit/in-flight `429`, validation `400`, 0 lộ `sources`). |

#### 2. Contract DTO / API — `POST /api/chatbot/messages`
| Trường | Kiểu | Validation & Nguồn |
|---|---|---|
| `sessionId` | `string` | Bắt buộc, regex `^[a-zA-Z0-9_-]{8,64}$`. |
| `message` | `string` | Bắt buộc sau trim + NFKC strip, độ dài `1..1000`. |
| *(Cấm client gửi)* | `systemPrompt`, `role`, `model`, `sources`, `productIds` | **Bị bỏ qua hoàn toàn** (không bind). |

- **Response `200 OK`:**
  ```json
  { "reply": "Với nhóm 4 người đi Đà Lạt...", "quickReplies": ["Xem Combo 4 người", "Chính sách đặt cọc"], "products": [{ "maSanPham": 4, "tenSanPham": "Combo Cắm Trại 4 Người", "giaThueNgay": 250000, "tienCoc": 900000, "hinhAnh": "/images/categories/combo.jpg", "duongDan": "/products/4" }], "fallback": false }
  ```
- **Mã lỗi:** `400 CHAT_INPUT_KHONG_HOP_LE`, `429 VUOT_GIOI_HAN_CHAT` (kèm `Retry-After`).

#### 3. Contract Method & Giao dịch
| Method | Input → Output | Đọc/Ghi/Tx/Lock/Quyền |
|---|---|---|
| `PromptInjectionGuard.*` | `(string)` → `(string / bool)` | Pure (0 I/O). |
| `ChatbotProxyService.GuiTinNhanAsync` | `(ChatMessageRequest, actorKey)` → `ChatMessageResponse` | `[AllowAnonymous]`; `ConcurrentDictionary` per-session semaphore (1 in-flight) + sliding window `20/min`; HTTP outbound timeout `20s` (0 DB tx mở); sau khi có kết quả mới đọc `SanPhams.AsNoTracking()` (allowlist `DangKinhDoanh`). |

#### 4. Trình tự code & Pitfalls
1. Viết `PromptInjectionGuard.cs` + `PromptInjectionGuardTests.cs` (xanh unit test trước).
2. Tạo `ChatbotOptions.cs`, `ChatbotDTOs.cs`, `IChatbotProxyService.cs`, `ChatbotProxyService.cs`, `ChatbotController.cs`.
3. Đăng ký DI + `HttpClient` trong `Program.cs`, thêm cấu hình vào `appsettings.json` & `.env.example`.
4. Viết `ChatbotProxyTests.cs` (mock n8n HTTP trả markdown-image/HTML/productId giả/timeout 504) → chạy `dotnet test`.
5. Cập nhật `docker-compose.n8n.yml` (thêm `pgvector:pg16` không mở `ports:`), viết `geargo_faq_chinh_sach.md` và 2 file workflow JSON (`$env.GEMINI_MODEL` & `$env.GEMINI_EMBEDDING_MODEL`).
6. Viết & chạy Playwright `chatbot_security_smoke.spec.ts`.
- **Pitfalls:** (a) Tuyệt đối không hardcode `gemini-2.5-flash` trong workflow JSON; (b) Giải phóng semaphore `1 in-flight/sessionId` trong `finally` để không khóa vĩnh viễn phiên khi timeout; (c) Không tin `X-Forwarded-For` tùy tiện từ client khi tính rate-limit.

#### 5. Ca kiểm tra & Đóng Task
- **xUnit:** Direct injection, Unicode Tag smuggling (`U+E0049...`), zero-width bypass, output sanitizer strip `![exfil](...)` & `<script>`, allowlist lọc bỏ `SanPham` `TamNgung`/không tồn tại, timeout → `fallback: true`.
- **Playwright API (`chatbot_security_smoke.spec.ts`):** Happy/Fallback `200` (không có key `sources`), input > 1000 hoặc `sessionId` có `../` → `400`, prompt injection + Unicode smuggling (Run-Twice Gate 2 phiên sạch), burst > 20 req/phút & concurrent flood → `429`.
- **Lệnh bàn giao:** `/dev-core feature-build` → `/dev-core test-code`

---

### TASK-06 `[P1]` — Floating AI Chatbot Widget (UI Kiểu ChatBot.com)
- **Branch:** `feature/task-06-floating-chat-widget` | **Phụ thuộc:** `TASK-03`, `TASK-05` | **Thẻ bảo mật:** `[Sec: Plain-Text-XSS-Safe, a11y]`

#### 1. File Checklist (Chi tiết từng file & thành phần sửa)
| Thao tác | Đường dẫn file | Thành phần & thay đổi cụ thể |
|---|---|---|
| `[CREATE]` | `frontend/src/services/api/chatbotApi.ts` | Hàm `sendChatMessage(req: { sessionId: string; message: string })` gọi `POST /api/chatbot/messages`. |
| `[CREATE]` | `frontend/src/modules/chatbot/useChatbotWidget.ts` | Hook quản lý `isOpen`, `status: "idle" \| "sending" \| "fallback" \| "error"`, danh sách tin nhắn (lưu `localStorage`, tối đa 50 tin), `sessionId` tạo qua `crypto.randomUUID()`, hàm `sendMessage`, `resetSession` (tạo UUID mới), phím tắt `Escape` đóng popup. |
| `[CREATE]` | `frontend/src/modules/chatbot/ChatProductCards.tsx` | Hiển thị tối đa 4 thẻ sản phẩm thật (ảnh, tên, giá/ngày, cọc), click gọi `useNavigate()` tới `/products/:id`. |
| `[CREATE]` | `frontend/src/modules/chatbot/FloatingChatWidget.tsx` | UI kiểu ChatBot.com: nút launcher tròn góc phải dưới, header xanh rừng thương hiệu GearGo + nút "Cuộc trò chuyện mới" + nút đóng, danh sách tin nhắn render **plain-text React thuần** (`SEC-02`, 0 `dangerouslySetInnerHTML`), typing indicator, Quick Replies chips, `ChatProductCards`, thẻ Fallback dẫn tới `/combos` & `/products`, ô nhập giới hạn 1000 ký tự. |
| `[CREATE]` | `frontend/src/styles/views/chatbot-widget.css` | Style responsive: desktop popup `380px × 560px` góc phải dưới (`z-index` chuẩn, không che header), mobile `<= 480px` full-screen drawer. |
| `[MODIFY]` | `frontend/src/layouts/PublicLayout.tsx` | Mount `<FloatingChatWidget />` duy nhất trong `PublicLayout` (tự động ẩn ở `/staff/*`, `/admin/*`, `/login`, `/register`). |
| `[CREATE]` | `frontend/test/chatbotWidget.test.tsx` | Vitest test mở/đóng, `Escape`, `sessionId` persistence, plain-text chống XSS `<img onerror=...>`, click Product Card, Fallback CTA. |
| `[CREATE]` | `tests/playwright/frontend/chatbot_widget_e2e.spec.ts` | Playwright E2E + Video UI (`1440×900` & `375px`). |

#### 2. Contract Hook & Giao dịch
| Hook | Input → Output | Ràng buộc |
|---|---|---|
| `useChatbotWidget` | `()` → `{ isOpen, setIsOpen, status, messages, sendMessage, resetSession }` | Chặn gửi khi `status === "sending"` hoặc tin rỗng; giới hạn 1000 ký tự; `localStorage` try/catch an toàn (không crash ở private mode). |

#### 3. Trình tự code & Pitfalls
1. Tạo `chatbotApi.ts` và `useChatbotWidget.ts`.
2. Tạo `ChatProductCards.tsx`, `FloatingChatWidget.tsx`, `chatbot-widget.css`.
3. Mount vào `PublicLayout.tsx` và import CSS.
4. Viết & chạy Vitest `chatbotWidget.test.tsx`.
5. Viết & chạy Playwright `chatbot_widget_e2e.spec.ts` + Video UI.
- **Pitfalls:** (a) Tuyệt đối không dùng markdown renderer có hỗ trợ ảnh/HTML; (b) Đảm bảo nút launcher có `aria-label` rõ ràng để Playwright locator `getByRole("button", ...)` ổn định.

#### 4. Ca kiểm tra & Đóng Task
- **Vitest (`chatbotWidget.test.tsx`):** Pass 100% các nhánh mở/đóng, `Escape`, XSS plain-text, Product Cards, Fallback.
- **Playwright E2E + Video (`chatbot_widget_e2e.spec.ts`):** Launcher mở/đóng, gửi Quick Reply & câu hỏi, không hiển thị ở `/staff/*` và `/login`, kiểm tra không thực thi `<img src=x onerror=...>`, mobile `375px` full-screen & `Escape`; 0 Console error; lưu `tests/evidence/videos/feature/YYYYMMDD_task06_chatbot_widget.webm`.
- **Lệnh bàn giao:** `/dev-core feature-build` → `/dev-core test-code`

---

### TASK-07 `[P2]` — Dọn Dẹp Cuối, Cập Nhật Tài Liệu & Full Playwright Regression
- **Branch:** `chore/task-07-cleanup-docs-verify` | **Phụ thuộc:** `TASK-01` → `TASK-06`

#### 1. File Checklist
| Thao tác | Đường dẫn file | Thành phần & thay đổi cụ thể |
|---|---|---|
| `[MODIFY]` | `frontend/src/styles/views/customer-portal.css` | Xóa toàn bộ class `.cp-ai-*` chết sau khi xóa `AIAdvisorView`; giữ/chuẩn hóa class cho `/combos`. |
| `[MODIFY]` | `tests/playwright/capture_71_ucs.mjs` | Cập nhật locator nút `Tư vấn AI` → `Combo` (`/combos`). |
| `[MODIFY]` | `README.md`, `integrations/n8n/README.md` | Cập nhật kiến trúc mới (`react-router` v7, `/combos`, `hinh_anh` danh mục, Chatbot Proxy + n8n PGVector RAG + biến `GEMINI_MODEL`/`GEMINI_EMBEDDING_MODEL`, giữ hướng dẫn n8n Email). |
| `[RUN]` | `graphify update .` | Cập nhật đồ thị AST sau khi thêm/xóa nhiều file. |

---

## 6. Ma Trận Chạy Lệnh Kiểm Chứng Cuối (`/dev-core test-code`)

```powershell
# 1. Backend build & Pure Core / Integration xUnit
dotnet build backend/GearGo.csproj
dotnet test backend/test/GearGo.Tests/GearGo.Tests.csproj

# 2. Frontend typecheck, production build & Vitest
Set-Location frontend; npm run build; npm test

# 3. Playwright API + E2E + Security Smoke + Video UI (từ tests/playwright)
Set-Location ../tests/playwright
npx playwright test backend/phan_he_02_tu_van_danh_muc_gio_thue backend/phan_he_06_san_pham_thiet_bi_bao_tri/phan_he_06_category_image.spec.ts backend/chatbot_security_smoke.spec.ts --project=backend --trace=on
npx playwright test frontend/phan_he_02_tu_van_danh_muc_gio_thue frontend/phan_he_06_san_pham_thiet_bi_bao_tri/category_and_product_images.spec.ts frontend/routing_react_router_v7.spec.ts frontend/chatbot_widget_e2e.spec.ts --project=frontend --trace=on

# 4. Sanity Grep: 0 dấu vết AI cũ & react-router-dom
Set-Location ../..
git grep -n -i -E "(TuVanAI|TuVanOptions|IAIProvider|ai-advisor|AIAdvisor|react-router-dom|routeMap)" -- backend/ frontend/src/ frontend/test/ .env.example integrations/
```
