import { Link } from "react-router";
import Icon from "../../components/Icon";
import { ProductCard } from "../catalog/products/ProductCard";
import { ComboCustomizerPanel } from "./ComboCustomizerPanel";
import { useCombosPage } from "./useCombosPage";

/**
 * Trang Combo Dã Ngoại (/combos) gồm 2 khối:
 * - Khối 1: Gói Combo trọn gói sẵn có từ kho GearGo (lọc theo danh mục Combo thật).
 * - Khối 2: Bộ Combo mẫu tùy chỉnh theo số người & nhu cầu, thêm nguyên tử vào giỏ.
 */
export default function CombosView() {
  const vm = useCombosPage();
  const { app } = vm;

  return (
    <div className="cb-page">
      {/* Banner giới thiệu ngắn gọn đầu trang — tối giản theo ngôn ngữ Alpine Fieldcraft */}
      <section className="cb-hero">
        <div className="cb-hero-inner">
          <div className="cb-hero-badge">
            <Icon name="package" size={14} /> Trọn bộ dã ngoại theo kịch bản chuyến đi
          </div>
          <h1 className="cb-hero-title">Combo Dã Ngoại GearGo</h1>
          <p className="cb-hero-desc">
            Chọn nhanh gói Combo đóng sẵn với giá ưu đãi, hoặc tùy chỉnh bộ đồ mẫu theo số người, quy mô tải cốp và thêm toàn bộ vào giỏ thuê trong một lần bấm.
          </p>
          <div className="cb-hero-actions">
            <a href="#preset-combos" className="cb-hero-cta">
              Tùy chỉnh bộ đồ theo chuyến đi
            </a>
            <Link to="/products" className="cb-hero-link">
              Xem tất cả thiết bị lẻ
            </Link>
          </div>
        </div>
      </section>

      <div className="cb-container">
        {/* Khối 1: Gói Combo trọn gói từ kho thật */}
        <section className="cb-section" aria-labelledby="store-combos-heading">
          <div className="cb-section-head">
            <div>
              <span className="cb-section-kicker">Khối 1 · Gói bán sẵn tại kho</span>
              <h2 id="store-combos-heading" className="cb-section-title">
                Gói Combo trọn gói tiết kiệm
              </h2>
              <p className="cb-section-sub">
                Đã phối sẵn thiết bị đồng bộ, kiểm định vệ sinh và đóng gói gọn gàng tại cửa hàng GearGo.
              </p>
            </div>
            <span className="cb-count-pill">
              <strong>{vm.storeCombos.length}</strong> gói đang mở thuê
            </span>
          </div>

          {vm.storeActionError && (
            <div role="alert" className="cb-alert cb-alert--error mb-4">
              <Icon name="alert-circle" size={16} />
              <span>{vm.storeActionError}</span>
            </div>
          )}

          {vm.catalogLoading ? (
            <div className="cb-skeleton-grid" role="status" aria-label="Đang tải gói combo">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="cb-skeleton-card" />
              ))}
            </div>
          ) : vm.catalogError ? (
            <div role="alert" className="cb-state-card">
              <Icon name="alert-circle" size={24} />
              <h3>Không thể tải danh sách gói Combo</h3>
              <p>{vm.catalogError}</p>
              <button type="button" onClick={() => { void vm.reloadCatalog(); }} className="cb-retry-btn">
                Thử lại
              </button>
            </div>
          ) : vm.storeCombos.length === 0 ? (
            <div className="cb-state-card">
              <Icon name="package" size={24} />
              <h3>Hiện chưa có gói Combo đóng sẵn nào</h3>
              <p>Bạn có thể tự ghép nhanh bộ đồ theo mẫu ở Khối 2 bên dưới hoặc duyệt danh mục thiết bị lẻ.</p>
              <Link to="/products" className="cb-retry-btn">
                Duyệt danh mục thuê đồ
              </Link>
            </div>
          ) : (
            <div className="cb-store-grid">
              {vm.storeCombos.map((combo) => (
                <ProductCard
                  key={combo.id}
                  product={combo}
                  avail={app.getAvailable(combo.id)}
                  inCart={app.cart.find((c) => c.productId === combo.id)}
                  days={vm.rentalDays}
                  datesSelected={vm.datesSelected}
                  onSelect={app.setSelectedProduct}
                  onQuickRent={(id) => { void vm.addStoreComboToCart(id); }}
                />
              ))}
            </div>
          )}
        </section>

        {/* Khối 2: Bộ Combo mẫu tùy chỉnh theo chuyến đi */}
        <section id="preset-combos" className="cb-section" aria-labelledby="preset-combos-heading">
          <div className="cb-section-head">
            <div>
              <span className="cb-section-kicker">Khối 2 · Gợi ý linh hoạt theo nhóm</span>
              <h2 id="preset-combos-heading" className="cb-section-title">
                Bộ Combo mẫu tùy chỉnh theo chuyến đi
              </h2>
              <p className="cb-section-sub">
                Chọn 1 trong 4 bộ mẫu khớp tự động với thiết bị đang sẵn hàng trong kho, tùy ý tăng giảm rồi thêm cả bộ vào giỏ.
              </p>
            </div>
          </div>

          <div className="cb-preset-grid" role="list" aria-label="Danh sách bộ combo mẫu">
            {vm.presets.map((preset) => {
              const active = preset.id === vm.selectedPreset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="listitem"
                  aria-pressed={active}
                  onClick={() => vm.selectPreset(preset.id)}
                  className={`cb-preset-card${active ? " is-active" : ""}`}
                >
                  <div className="cb-preset-top">
                    <span className="cb-preset-badge">{preset.badge}</span>
                    <span className="cb-preset-people">
                      <Icon name="users" size={14} /> {preset.peopleLabel}
                    </span>
                  </div>
                  <div className="cb-preset-name">{preset.name}</div>
                  <div className="cb-preset-trip">{preset.tripType}</div>
                  {preset.packScale && (
                    <div className="cb-preset-scale">
                      <Icon name="box" size={13} /> {preset.packScale}
                    </div>
                  )}
                  <p className="cb-preset-summary">{preset.summary}</p>
                  <div className="cb-preset-foot">
                    <span className="cb-preset-highlight">✓ {preset.highlight}</span>
                    <span className="cb-preset-cta">
                      {active ? "Đang tùy chỉnh" : "Tùy chỉnh bộ"}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <ComboCustomizerPanel
            preset={vm.selectedPreset}
            items={vm.draftItems}
            extraProducts={vm.availableExtraProducts}
            totals={vm.totals}
            status={vm.status}
            pickupDate={app.pickupDate}
            returnDate={app.returnDate}
            datesSelected={vm.datesSelected}
            errorMessage={vm.errorMessage}
            conflictMessage={vm.conflictMessage}
            authPromptOpen={vm.authPromptOpen}
            onScheduleChange={vm.handleScheduleChange}
            onUpdateQty={vm.updateItemQty}
            onRemoveItem={vm.removeItem}
            onAddExtraProduct={vm.addProductToDraft}
            onResetPreset={vm.resetCurrentPreset}
            onSubmitCombo={vm.submitComboToCart}
            onDismissConflict={vm.dismissConflict}
            onDismissAuthPrompt={vm.dismissAuthPrompt}
          />
        </section>
      </div>
    </div>
  );
}
