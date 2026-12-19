import { useState, useEffect } from "react";
import { useApp } from "../../context/AppContext";
import { isRealApiEnabled } from "../../services/apiClient";

import { catalogApi } from "../../services/api/catalogApi";

import { fmt, type Category } from "../../store";
import { resolveAssetUrl } from "../../utils/formatters";
import Icon from "../../components/Icon";

import { CategoryForm } from "./forms/CategoryForm";
import { Can } from "../../features/permissions/PermissionsContext";
import { Permissions } from "../../constants/permissions";
import Pagination from "../../components/ui/Pagination";
import { usePagination } from "../../hooks/usePagination";

export function CategoriesTab({ app }: { app: ReturnType<typeof useApp> }) {
  const [action, setAction] = useState<Category | "new" | null>(null);
  const [message, setMessage] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [togglingId, setTogglingId] = useState<string | null>(null);
  // [DM-02] Hỗ trợ nút Xóa danh mục (UC48 / UC6.4)
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const catData = [...app.categories]
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .filter((category) => {
      const q = searchTerm.trim().toLowerCase();
      const matchSearch = !q || category.name.toLowerCase().includes(q) || (category.description || "").toLowerCase().includes(q);
      const matchStatus = statusFilter === "all" || category.status === statusFilter;
      return matchSearch && matchStatus;
    })
    .map((category) => ({
      category,
      products: app.products.filter((p) => p.categoryId === category.id),
      equipment: app.equipment.filter((e) => app.products.find((p) => p.id === e.productId)?.categoryId === category.id),
    }));
  const paging = usePagination(catData, 6);

  return (
    <div>
      <div className="flex justify-between items-center mb-4 flex-wrap gap-2">
        <h2 className="adm-page-title adm-page-title--compact">Quản lý danh mục</h2>
        {/* v2 §P3 — nút tạo danh mục bọc theo DanhMuc_Quan (demo pattern <Can>) */}
        <Can perm={Permissions.DanhMuc_Quan}>
          <button onClick={() => setAction("new")} className="adm-btn-primary">+ Thêm danh mục</button>
        </Can>
      </div>
      {/* Bộ lọc tra cứu danh mục theo từ khóa và trạng thái (UC6.3) */}
      <div className="flex gap-2.5 mb-4 flex-wrap items-center">
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Tìm kiếm tên danh mục..."
          aria-label="Tìm kiếm danh mục"
          className="input-field"
          style={{ maxWidth: 280 }}
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "all" | "active" | "inactive")}
          aria-label="Lọc trạng thái danh mục"
          className="input-field"
          style={{ maxWidth: 190 }}
        >
          <option value="all">Tất cả trạng thái</option>
          <option value="active">Đang hiển thị</option>
          <option value="inactive">Đang ẩn</option>
        </select>
      </div>
      {message && <div role="alert" className="adm-alert is-error-solid adm-alert--block">{message}</div>}
      {paging.pagedItems.length === 0 ? (
        <div className="p-10 text-center bg-white rounded-2xl border border-[var(--color-bone)] text-sm text-gray-500">
          Không tìm thấy danh mục nào phù hợp với từ khóa hoặc bộ lọc hiện tại.
        </div>
      ) : (
      <div className="adm-cat-grid">
        {paging.pagedItems.map((c) => {
          const avail = c.equipment.filter((e) => e.equipmentStatus === "Sẵn sàng").length;
          const catImageUrl = resolveAssetUrl(c.category.image);
          const showThumb = Boolean(catImageUrl) && !brokenImages[`${c.category.id}:${catImageUrl}`];
          return (
            /* Làm mờ thẻ danh mục khi đang ở trạng thái tạm ẩn */
            <div key={c.category.id} className={`adm-cat-card ${c.category.status === "inactive" ? "is-inactive" : ""}`}>
              <div className="adm-cat-banner">
                {showThumb ? (
                  <img
                    src={catImageUrl}
                    alt={c.category.name}
                    className="adm-cat-thumb"
                    onError={() =>
                      setBrokenImages((prev) => ({ ...prev, [`${c.category.id}:${catImageUrl}`]: true }))
                    }
                  />
                ) : (
                  <span className="adm-cat-icon"><Icon name="tag" size={22} /></span>
                )}
                <div>
                  <div className="adm-cat-name">{c.category.name}</div>
                  <div className="adm-cat-meta">{c.products.length} sản phẩm · {c.equipment.length} thiết bị</div>
                  {/* [DM-02] Hiển thị tên danh mục cha nếu có để phân biệt phân cấp. */}
                  {c.category.parentId && (
                    <div className="adm-cat-meta text-xs text-gray-500">
                      Danh mục cha: <strong>{app.categories.find((p) => p.id === c.category.parentId)?.name ?? `#${c.category.parentId}`}</strong>
                    </div>
                  )}
                </div>
              </div>
              <div className="adm-cat-body">
                {c.products.map((p) => (
                  <div key={p.id} className="adm-cat-prod-row">
                    <div>
                      <div className="font-semibold">{p.name}</div>
                      <div className="adm-cell-sub">{p.brand}</div>
                    </div>
                    <div className="adm-cell-right">
                      <div className="adm-cell-mono font-semibold text-[var(--color-forest)]">{fmt(p.pricePerDay)}/ngày</div>
                      <span className={`adm-pill adm-pill--round adm-pill--xs ${p.status === "active" ? "is-success" : "is-neutral"}`}>{p.status === "active" ? "Đang kinh doanh" : "Tạm dừng"}</span>
                    </div>
                  </div>
                ))}
                <div className="flex justify-between mt-3 text-[0.78rem]">
                  <span className="adm-muted-note">Thiết bị sẵn sàng</span>
                  <span className={`adm-avail-count ${avail > 0 ? "is-ok" : ""}`}>{avail} / {c.equipment.length}</span>
                </div>
              </div>
              <div className="adm-cat-footer">
                {/* v2 §P3 — Sửa + Ẩn/Hiện bọc DanhMuc_Quan */}
                <Can perm={Permissions.DanhMuc_Quan}>
                  <button onClick={() => setAction(c.category)} className="adm-btn-parchment adm-btn-flex">Sửa</button>
                  <button
                    disabled={togglingId === c.category.id}
                    onClick={async () => {
                      const nextStatus = c.category.status === "active" ? "inactive" : "active";
                      if (app.realApi || isRealApiEnabled()) {
                        const catId = Number(c.category.id);
                        if (Number.isNaN(catId)) {
                          return setMessage("ID danh mục không hợp lệ.");
                        }
                        setTogglingId(c.category.id);
                        try {
                          await catalogApi.adminDoiTrangThaiDanhMuc(catId, nextStatus === "active" ? "HienThi" : "TamAn");
                          await app.refreshCatalog?.();
                          setMessage("");
                        } catch (err) {
                          setMessage(err instanceof Error ? err.message : "Lỗi cập nhật trạng thái danh mục");
                        } finally {
                          setTogglingId(null);
                        }
                        return;
                      }
                      const result = app.setCategoryStatus(c.category.id, nextStatus);
                      setMessage(result.ok ? "" : result.message);
                    }}
                    className="adm-btn-parchment adm-btn-flex"
                  >
                    {togglingId === c.category.id ? "Đang lưu..." : c.category.status === "active" ? "Ẩn" : "Hiện"}
                  </button>
                  {/* [DM-02] Nút Xóa danh mục (UC48 / UC6.4): Backend đã có ràng buộc DANH_MUC_DANG_CO_SAN_PHAM / DANH_MUC_DANG_CO_CON. */}
                  <button
                    disabled={deletingId === c.category.id}
                    onClick={async () => {
                      if (!(app.realApi || isRealApiEnabled())) {
                        return setMessage("Chỉ hỗ trợ xóa danh mục ở chế độ Real API.");
                      }
                      const catId = Number(c.category.id);
                      if (Number.isNaN(catId)) {
                        return setMessage("ID danh mục không hợp lệ.");
                      }
                      if (!window.confirm(`Xác nhận xóa danh mục "${c.category.name}"? Thao tác không thể hoàn tác.`)) return;
                      setDeletingId(c.category.id);
                      try {
                        await catalogApi.adminXoaDanhMuc(catId);
                        await app.refreshCatalog?.();
                        setMessage("");
                      } catch (err) {
                        setMessage(err instanceof Error ? err.message : "Lỗi xóa danh mục.");
                      } finally {
                        setDeletingId(null);
                      }
                    }}
                    className="adm-btn-parchment adm-btn-flex"
                  >
                    {deletingId === c.category.id ? "Đang xóa..." : "Xóa"}
                  </button>
                </Can>
              </div>
            </div>
          );
        })}
      </div>
      )}
      <Pagination
        page={paging.page}
        totalPages={paging.totalPages}
        totalItems={paging.totalItems}
        startIndex={paging.startIndex}
        endIndex={paging.endIndex}
        onPageChange={paging.setPage}
        itemLabel="danh mục"
      />
      {action && <CategoryForm app={app} category={action === "new" ? undefined : action} onClose={() => setAction(null)} />}
    </div>
  );
}

// ─── Products Tab (UC6.7: Tìm kiếm & Lọc danh mục) ──────────────────────────
