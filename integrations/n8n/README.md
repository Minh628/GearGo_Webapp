# Tích hợp n8n — Email & Chatbot AI RAG (PGVector + Gemini) cho GearGo

Thư mục này chứa hạ tầng `n8n` self-host kèm cơ sở dữ liệu vector nội bộ `pgvector/pgvector:pg16` phục vụ 2 nhóm luồng độc lập:
1. **Gửi Email giao dịch (`workflow_gui_email.json`)** — giữ nguyên cơ chế webhook email cho xác nhận đơn, OTP và thông báo.
2. **Chatbot AI RAG 2-workflow (`workflow_rag_ingest_geargo.json` + `workflow_chatbot_rag_gemini.json`)** — phục vụ Floating AI Chatbot Widget thông qua Backend Proxy (`POST /api/chatbot/messages`).

---

## 1. Kiến trúc Hybrid & Nguyên tắc Bảo mật

- **Backend Proxy bắt buộc:** Frontend chỉ gọi `POST /api/chatbot/messages` (timeout `35s`, không bao giờ gọi trực tiếp n8n Webhook). Backend thực hiện `PromptInjectionGuard` (NFKC + lọc ký tự tàng hình/Unicode Tag + chặn injection + `SanitizeOutput`), rate-limit `20 req/phút` + tối đa `1 in-flight/sessionId`, timeout `30s` ngoài DB transaction, và đối chiếu allowlist sản phẩm `DangKinhDoanh` từ PostgreSQL trước khi trả `ChatProductCardDto[]`.
- **Hybrid Live DB + RAG Chính sách/FAQ:**
  - **Live DB Query realtime:** n8n gọi `POST /api/chatbot/internal/catalog-search` (khóa fail-closed `X-N8N-API-KEY`) để truy vấn trực tiếp giá thuê (`decimal`), danh mục, sản phẩm mới nhất và tồn kho theo khoảng ngày (`KhaDungService`). Sản phẩm **không còn** nằm trong RAG tĩnh để tránh trễ 6h/stale.
  - **3 nguồn RAG tin cậy (Admin-trusted):** `workflow_rag_ingest_geargo.json` chỉ đọc `DANH_MUC_SAN_PHAM` (`HienThi`), `CHINH_SACH` (hiện hành) và `knowledge/geargo_faq_chinh_sach.md`. **TUYỆT ĐỐI KHÔNG** ingest `SAN_PHAM` hay `DANH_GIA` (`SEC-03`).
  - **Chat Memory bền vững:** Lưu lịch sử 6 lượt gần nhất (TTL 24h) vào bảng `chat_history` trong PGVector nội bộ.
  - **Re-ingest tức thì:** Hỗ trợ Webhook `POST /webhook/geargo-rag-reingest` (fail-closed `X-N8N-API-KEY`), endpoint Admin `POST /api/chatbot/reingest` (`ChinhSach_Quan`) và tự động kích hoạt sau khi `ChinhSachService.TaoPhienBanAsync` commit.
- **PGVector nội bộ (`internal-only`):** Service `pgvector` trong `docker-compose.n8n.yml` chỉ dùng `expose: ["5432"]` trong mạng `geargo_rag_internal`, không mở `ports:` ra host (`SEC-04`).
- **Cấu hình model động (0 hardcode):** Mọi tên model Gemini đều đọc từ biến môi trường `GEMINI_MODEL` và `GEMINI_EMBEDDING_MODEL` (mặc định `gemini-embedding-001` khóa `outputDimensionality: 768`, thay cho `text-embedding-004` đã ngừng hỗ trợ 14/01/2026).

---

## 2. Biến môi trường cần cấu hình (`.env`)

Tham khảo mẫu đầy đủ tại [`.env.example`](../../.env.example):

```env
# ── Chatbot AI Hybrid (Live DB + n8n PGVector + Gemini động) ──
CHATBOT_WEBHOOK_URL=http://localhost:5678/webhook/geargo-chatbot
CHATBOT_REINGEST_WEBHOOK_URL=http://localhost:5678/webhook/geargo-rag-reingest
CHATBOT_N8N_API_KEY=CHANGE_ME_RANDOM_N8N_CHATBOT_KEY
GEARGO_BACKEND_URL=http://host.docker.internal:5000
GEMINI_API_KEY=CHANGE_ME_GEMINI_API_KEY
GEMINI_MODEL=gemini-2.5-flash
GEMINI_EMBEDDING_MODEL=gemini-embedding-001
PGVECTOR_PASSWORD=CHANGE_ME_PGVECTOR_STRONG_PASSWORD

# ── Kết nối PostgreSQL ứng dụng GearGo cho workflow Ingest ──
GEARGO_DB_HOST=host.docker.internal
GEARGO_DB_PORT=5432
GEARGO_DB_NAME=GearGoDb
GEARGO_DB_USER=postgres
GEARGO_DB_PASSWORD=CHANGE_ME

# ── Email (Ưu tiên n8n Webhook -> SMTP fallback) ──
N8n__EmailWebhookUrl=http://localhost:5678/webhook/geargo-gui-email
N8n__ApiKey=
EMAIL_FROM=no-reply@geargo.vn
N8N_SMTP_CREDS=
```

---

## 3. Khởi chạy & Thiết lập lần đầu

```powershell
docker compose -f integrations/n8n/docker-compose.n8n.yml up -d
```

Trong lần khởi tạo volume đầu tiên, entrypoint tự động import `geargo-smtp.json` cùng 3 workflow (`workflow_gui_email.json`, `workflow_rag_ingest_geargo.json`, `workflow_chatbot_rag_gemini.json`).

Sau đó mở `http://localhost:5678` và thực hiện 3 bước:
1. Tạo 2 PostgreSQL Credentials trong n8n:
   - **`GearGo App PostgreSQL`**: trỏ tới DB ứng dụng (`host.docker.internal:5432` hoặc giá trị `GEARGO_DB_*`).
   - **`GearGo PGVector Internal`**: trỏ tới host `pgvector`, port `5432`, DB `geargo_rag`, user `geargo_rag`, password `${PGVECTOR_PASSWORD}`.
2. Chạy thủ công **`workflow_rag_ingest_geargo.json`** lần đầu (hoặc gọi `POST /api/chatbot/reingest` bằng tài khoản có quyền `ChinhSach.Quan`) để khởi tạo bảng `rag_documents` (vector 768 chiều) + `chat_history` và nạp 3 nguồn tri thức tin cậy.
   - *Lưu ý khi nâng cấp từ bản cũ (`text-embedding-004`):* Volume `n8n_data` cũ đã có cờ `.geargo_imported` nên cần re-import lại 2 file JSON workflow trong n8n (hoặc xóa volume `n8n_data` rồi `up -d`), sau đó chạy lại `workflow_rag_ingest_geargo.json` 1 lần để dọn sạch bản ghi `SanPham` cũ và re-embed theo 768 chiều.
3. Bật **Active** cho:
   - **`workflow_gui_email.json`** → webhook `POST http://localhost:5678/webhook/geargo-gui-email`
   - **`workflow_rag_ingest_geargo.json`** → schedule 6h + webhook `POST http://localhost:5678/webhook/geargo-rag-reingest` (fail-closed `X-N8N-API-KEY`)
   - **`workflow_chatbot_rag_gemini.json`** → webhook `POST http://localhost:5678/webhook/geargo-chatbot` (fail-closed `X-N8N-API-KEY`)

> **Fallback an toàn:** Khi chưa khởi chạy n8n hoặc webhook timeout (`30s`), `ChatbotProxyService` tự động trả về `fallback: true` cùng gợi ý điều hướng trực tiếp tới `/combos` và `/products` trên Floating Chat Widget.
