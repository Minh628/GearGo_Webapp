import { useNavigate } from "react-router";
import Icon from "../../components/Icon";
import Pagination from "../../components/ui/Pagination";
import { usePagination } from "../../hooks/usePagination";
import { ProductDetailView } from "./products/ProductDetailView";
import { useProductsCatalog } from "./products/useProductsCatalog";
import { ProductFiltersBar } from "./products/ProductFiltersBar";
import { ProductCard } from "./products/ProductCard";

/**
 * Trang Danh mục sản phẩm thuê đồ & điều hướng sang trang Chi tiết sản phẩm (UC2.1, UC2.2, UC2.3).
 */
export default function ProductsView() {
  const vm = useProductsCatalog();
  const { app, routeProductId } = vm;
  const navigate = useNavigate();
  const paging = usePagination(vm.filtered, 6);
  const cartQty = app.cart.reduce((sum, item) => sum + item.qty, 0);

  if (routeProductId) {
    const p = app.products.find((prod) => prod.id === routeProductId) ?? vm.detailProduct;
    if (!p) {
      const isInitialDetailLoading =
        app.realApi &&
        (vm.detailStatus === "loading" ||
          (vm.detailStatus === "idle" && /^\d+$/.test(routeProductId)));

      if (isInitialDetailLoading) {
        return (
          <div role="status" className="min-h-[40vh] flex items-center justify-center text-sm text-[var(--color-sage)]">
            Đang tải chi tiết sản phẩm…
          </div>
        );
      }

      if (app.realApi && vm.detailStatus === "error") {
        return (
          <div className="lp-catalog-container">
            <div role="alert" className="lp-empty-card">
              <div className="lp-empty-icon"><Icon name="alert-circle" size={24} /></div>
              <h2 className="lp-empty-title">Không thể tải chi tiết sản phẩm</h2>
              <p className="lp-empty-desc">
                {vm.detailError || "Máy chủ tạm thời không phản hồi. Vui lòng thử lại sau ít phút."}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button type="button" onClick={vm.retryDetail} className="lp-empty-btn">
                  Thử lại
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/products")}
                  className="lp-empty-btn"
                  style={{ background: "var(--bg-paper)", color: "var(--ink-primary)", border: "1px solid var(--line-strong)" }}
                >
                  Quay lại danh sách sản phẩm
                </button>
              </div>
            </div>
          </div>
        );
      }

      return (
        <div className="lp-catalog-container">
          <div className="lp-empty-card">
            <div className="lp-empty-icon"><Icon name="search" size={24} /></div>
            <h2 className="lp-empty-title">Không tìm thấy sản phẩm</h2>
            <p className="lp-empty-desc">Sản phẩm bạn tìm không tồn tại hoặc đã ngừng kinh doanh.</p>
            <button type="button" onClick={() => navigate("/products")} className="lp-empty-btn">
              Quay lại danh sách sản phẩm
            </button>
          </div>
        </div>
      );
    }
    return (
      <ProductDetailView
        app={app}
        product={p}
        detailAvail={vm.detailAvail}
        detailSummary={vm.detailSummary}
        detailReviews={vm.detailReviews}
        reviewsLoading={vm.reviewsLoading}
        datesSelected={vm.datesSelected}
        hasBothDates={vm.hasBothDates}
        detailTab={vm.detailTab}
        setDetailTab={vm.setDetailTab}
        cartSyncMsg={vm.cartSyncMsg}
        qty={vm.qty}
        setQty={vm.setQty}
        handleAddToCartRealAware={vm.handleAddToCartRealAware}
      />
    );
  }

  return (
    <div className="lp-catalog-container">
      <div className="lp-breadcrumb">Trang chủ / <strong>Thuê đồ</strong></div>
      <div className="mobile-stack flex justify-between items-end gap-4 mb-5">
        <div>
          <h1 className="lp-catalog-title">Tìm đồ cho chuyến đi</h1>
          <p className="lp-catalog-subtitle">Chọn thời gian để xem số lượng có thể đặt chính xác (Tính theo block 24h làm tròn lên).</p>
        </div>
        <div className="lp-catalog-count"><strong>{vm.filtered.length}</strong> sản phẩm phù hợp</div>
      </div>

      {/* Filter bar */}
      <ProductFiltersBar
        pickupDate={app.pickupDate}
        pickupHour={app.pickupHour}
        returnDate={app.returnDate}
        returnHour={app.returnHour}
        setPickupDate={app.setPickupDate}
        setPickupHour={app.setPickupHour}
        setReturnDate={app.setReturnDate}
        setReturnHour={app.setReturnHour}
        days={app.getDays()}
        datesSelected={vm.datesSelected}
        hasBothDates={vm.hasBothDates}
        search={vm.search}
        setSearch={vm.setSearch}
        brand={vm.brand}
        setBrand={vm.setBrand}
        brands={vm.brands}
        sort={vm.sort}
        setSort={vm.setSort}
        category={vm.category}
        setCategory={vm.setCategory}
        categories={vm.categories}
        onResetFilters={vm.resetFilters}
      />

      {vm.filtered.length === 0 && (
        <div className="lp-empty-card">
          <div className="lp-empty-icon"><Icon name="search" size={24} /></div>
          <h2 className="lp-empty-title">Không tìm thấy sản phẩm phù hợp</h2>
          <p className="lp-empty-desc">Thử đổi từ khóa, thương hiệu hoặc danh mục.</p>
          <button
            onClick={vm.resetFilters}
            className="lp-empty-btn"
          >
            Xóa bộ lọc
          </button>
        </div>
      )}

      <div className="grid gap-6 lp-catalog-grid">
        {paging.pagedItems.map((p) => (
          <ProductCard
            key={p.id}
            product={p}
            avail={app.getAvailable(p.id)}
            inCart={app.cart.find((c) => c.productId === p.id)}
            days={app.getDays()}
            datesSelected={vm.datesSelected}
            onSelect={app.setSelectedProduct}
            onQuickRent={(id) => { void vm.handleAddToCartRealAware(id, 1, false); }}
          />
        ))}
      </div>

      <Pagination
        page={paging.page}
        totalPages={paging.totalPages}
        totalItems={paging.totalItems}
        startIndex={paging.startIndex}
        endIndex={paging.endIndex}
        onPageChange={(next) => {
          paging.setPage(next);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        itemLabel="sản phẩm"
      />

      {/* Signature Moment 1 (Mobile): Thanh tóm tắt lịch thuê & giỏ hàng dính đáy < 768px (0 nhân đôi input[type=date]) */}
      <div className="lp-mobile-dock" role="region" aria-label="Tóm tắt lịch thuê nhanh">
        <div className="lp-mobile-dock-info">
          <span className="lp-mobile-dock-days font-mono-num">
            {vm.datesSelected ? `${app.getDays()} ngày thuê` : "Chưa chọn lịch"}
          </span>
          <span className="lp-mobile-dock-sub">
            {vm.datesSelected ? `${app.pickupDate} → ${app.returnDate}` : "Chọn ngày để xem tồn kho"}
          </span>
        </div>
        {cartQty > 0 ? (
          <button type="button" onClick={() => navigate("/cart")} className="lp-mobile-dock-cta">
            Giỏ thuê ({cartQty})
          </button>
        ) : (
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="lp-mobile-dock-cta"
          >
            {vm.datesSelected ? "Đổi lịch" : "Chọn ngày"}
          </button>
        )}
      </div>
    </div>
  );
}
