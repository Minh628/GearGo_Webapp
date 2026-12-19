import { useRef, useState } from "react";
import { useApp } from "../../../context/AppContext";
import { isRealApiEnabled } from "../../../services/apiClient";
import { catalogApi } from "../../../services/api/catalogApi";
import { type Category } from "../../../store";
import { resolveAssetUrl, toRelativeAssetUrl } from "../../../utils/formatters";
import { FormModal, FormActions } from "../../inventory/forms/FormModal";

/**
 * Kiểm tra nhanh ở phía client để phản hồi tức thì khi dán URL sai giao thức;
 * Backend vẫn thực thi allowlist đầy đủ bằng ImageUrlValidator.
 */
function validateClientImageUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.length > 500) return "Đường dẫn hình ảnh không được vượt quá 500 ký tự.";
  if (trimmed.startsWith("/images/") || trimmed.startsWith("/uploads/") || trimmed.startsWith("https://")) {
    if (trimmed.includes("..") || trimmed.includes("\\")) {
      return "Đường dẫn hình ảnh không được chứa ký tự thoát thư mục.";
    }
    return null;
  }
  return "Chỉ chấp nhận đường dẫn /images/..., /uploads/... hoặc URL https:// công khai.";
}

export function CategoryForm({ app, category, onClose }: { app: ReturnType<typeof useApp>; category?: Category; onClose: () => void }) {
  const [form, setForm] = useState<Category>(
    category
      ? { ...category, image: category.image ? toRelativeAssetUrl(category.image) : "" }
      : { id: "", parentId: null, name: "", description: "", image: "", displayOrder: app.categories.length + 1, status: "active" }
  );
  const [error, setError] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [previewBroken, setPreviewBroken] = useState(false);
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Đấu nối API Quản trị danh mục (UC44, UC45, UC46 / UC6.1, UC6.2)
  // [DM-05] Lọc bỏ toàn bộ cây con/cháu của danh mục đang sửa khỏi dropdown chọn danh mục cha.
  const descendantIds = (() => {
    if (!form.id) return new Set<string>();
    const ids = new Set<string>([form.id]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const c of app.categories) {
        if (c.parentId && ids.has(c.parentId) && !ids.has(c.id)) {
          ids.add(c.id);
          changed = true;
        }
      }
    }
    return ids;
  })();

  const handleUploadFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setUploadError("");
    setError("");
    if (!isRealApiEnabled()) {
      setUploadError("Chế độ mô phỏng không hỗ trợ tải tệp lên máy chủ; vui lòng dán đường dẫn /images/categories/...");
      return;
    }
    setUploading(true);
    try {
      const uploadedUrl = await catalogApi.uploadCategoryImage(file);
      const relativeUrl = toRelativeAssetUrl(uploadedUrl);
      setForm((prev) => ({ ...prev, image: relativeUrl }));
      setPreviewBroken(false);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Tải ảnh danh mục lên thất bại.");
    } finally {
      setUploading(false);
    }
  };

  const previewSrc = resolveAssetUrl(form.image);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");

    // [DM-05] Validate tên danh mục và URL ảnh trước khi gọi API.
    if (!form.name.trim()) {
      return setError("Vui lòng nhập tên danh mục.");
    }
    const normalizedImage = toRelativeAssetUrl(form.image ?? "");
    const imageValidationErr = validateClientImageUrl(normalizedImage);
    if (imageValidationErr) {
      return setError(imageValidationErr);
    }

    if (isRealApiEnabled()) {
      setLoading(true);
      try {
        const maDanhMucChaNum = form.parentId && !isNaN(Number(form.parentId)) ? Number(form.parentId) : null;
        const payload = {
          tenDanhMuc: form.name.trim(),
          maDanhMucCha: maDanhMucChaNum,
          moTa: form.description || "",
          hinhAnh: normalizedImage || null,
          thuTuHienThi: Number(form.displayOrder) || 0,
          trangThai: form.status === "active" ? "HienThi" : "TamAn",
        };
        if (category?.id && !isNaN(Number(category.id))) {
          // UC46 / UC6.2: Cập nhật danh mục
          const updated = await catalogApi.adminCapNhatDanhMuc(Number(category.id), payload);
          form.id = String(updated.maDanhMuc);
        } else {
          // UC44 / UC6.1: Thêm danh mục mới (Backend kiểm tra chống vòng lặp cha-con UC45)
          const created = await catalogApi.adminTaoDanhMuc(payload);
          form.id = String(created.maDanhMuc);
        }
      } catch (err) {
        setLoading(false);
        return setError(err instanceof Error ? err.message : "Không thể lưu danh mục lên máy chủ.");
      }
      await app.refreshCatalog?.();
      setLoading(false);
      onClose();
      return;
    }

    const result = app.saveCategory({ ...form, image: normalizedImage || undefined });
    if (!result.ok) return setError(result.message);
    onClose();
  };

  return (
    <FormModal
      title={category ? "Sửa danh mục" : "Thêm danh mục"}
      description="Dữ liệu được lưu thật và dùng chung cho sản phẩm, kho và trang khách."
      onClose={onClose}
    >
      <form onSubmit={submit} className="grid gap-4 mt-5">
        <div className="responsive-two-column adm-grid-2">
          <label className="adm-label">
            Tên danh mục
            <input autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="adm-field" />
          </label>
          <label className="adm-label">
            Danh mục cha
            <select value={form.parentId ?? ""} onChange={(e) => setForm({ ...form, parentId: e.target.value || null })} className="adm-field">
              <option value="">Không có</option>
              {app.categories
                .filter((item) => !descendantIds.has(item.id))
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
            </select>
          </label>
          <label className="adm-label">
            Thứ tự hiển thị
            <input type="number" min="0" value={form.displayOrder} onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })} className="adm-field" />
          </label>
          <label className="adm-label">
            Trạng thái
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as Category["status"] })} className="adm-field">
              <option value="active">Hoạt động</option>
              <option value="inactive">Tạm ẩn</option>
            </select>
          </label>
        </div>

        {/* Hình ảnh danh mục: hỗ trợ cả tải tệp (.jpg/.png/.webp <= 5MB) lẫn dán URL trực tiếp */}
        <div className="adm-cat-img-box">
          <div className="adm-cat-img-header">
            <label htmlFor="cat-image-url-input" className="adm-label mb-0">
              Hình ảnh danh mục
            </label>
            <div className="adm-cat-img-actions">
              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                aria-label="Tải ảnh danh mục lên"
                onChange={handleUploadFile}
                className="sr-only"
              />
              <button
                type="button"
                disabled={uploading || loading}
                onClick={() => fileInputRef.current?.click()}
                className="adm-btn-parchment adm-cat-img-btn"
              >
                {uploading ? "Đang tải ảnh lên..." : "Tải ảnh lên"}
              </button>
              {form.image?.trim() && (
                <button
                  type="button"
                  disabled={uploading || loading}
                  onClick={() => {
                    setForm((prev) => ({ ...prev, image: "" }));
                    setPreviewBroken(false);
                    setUploadError("");
                  }}
                  className="adm-btn-parchment adm-cat-img-btn"
                >
                  Xóa ảnh
                </button>
              )}
            </div>
          </div>

          <input
            id="cat-image-url-input"
            type="text"
            value={form.image ?? ""}
            onChange={(e) => {
              setForm({ ...form, image: e.target.value });
              setPreviewBroken(false);
              setUploadError("");
            }}
            placeholder="/images/categories/tent.jpg hoặc https://images.unsplash.com/..."
            aria-label="URL hình ảnh danh mục"
            className="adm-field"
          />

          {uploadError && (
            <div role="alert" className="adm-alert is-error-solid adm-alert--block mb-0">
              {uploadError}
            </div>
          )}

          {previewSrc && !previewBroken ? (
            <div className="adm-cat-img-preview-row">
              <img
                src={previewSrc}
                alt={`Xem trước ${form.name || "danh mục"}`}
                className="adm-cat-img-preview"
                onError={() => setPreviewBroken(true)}
              />
              <div className="adm-cat-img-hint">
                Đang hiển thị xem trước ảnh đại diện. Ảnh sẽ xuất hiện ở bảng quản trị và khối Danh mục phổ biến trên trang chủ.
              </div>
            </div>
          ) : (
            <div className="adm-cat-img-empty">
              {previewBroken
                ? "Không thể tải ảnh từ đường dẫn này. Hãy kiểm tra lại URL hoặc tải ảnh khác lên."
                : "Chưa có ảnh danh mục — trang chủ sẽ tự dùng ảnh mặc định theo tên danh mục."}
            </div>
          )}
        </div>

        <label className="adm-label">
          Mô tả
          <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="adm-field" />
        </label>
        {error && <div role="alert" className="adm-alert is-error-solid adm-alert--block mb-0">{error}</div>}
        <FormActions onClose={onClose} loading={loading || uploading} />
      </form>
    </FormModal>
  );
}

