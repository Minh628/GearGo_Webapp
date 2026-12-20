import { useState } from "react";
import { useNavigate } from "react-router";
import Icon from "../../components/Icon";
import { fmt, type Product } from "../../store";
import { resolveAssetUrl } from "../../services/apiClient";
import { addDaysToDateStr, getTodayDateStr } from "../orders/customerUtils";
import type { XuLyXungDotLich } from "../../services/api/rentalCartApi";
import type { ComboDraftItem, ComboTotals, PresetCombo } from "./comboPresets";
import type { ComboPageStatus } from "./useCombosPage";
import { ComboDialogs } from "./ComboDialogs";

interface ComboCustomizerPanelProps {
  preset: PresetCombo;
  items: ComboDraftItem[];
  extraProducts: Product[];
  totals: ComboTotals;
  status: ComboPageStatus;
  pickupDate: string;
  returnDate: string;
  datesSelected: boolean;
  errorMessage: string;
  conflictMessage: string;
  authPromptOpen: boolean;
  onScheduleChange: (pickup: string, ret: string, changed: "pickup" | "return") => void;
  onUpdateQty: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onAddExtraProduct: (productId: string) => void;
  onResetPreset: () => void;
  onSubmitCombo: (xuLyXungDotLich?: XuLyXungDotLich) => Promise<void>;
  onDismissConflict: () => void;
  onDismissAuthPrompt: () => void;
}

/**
 * Bảng tùy chỉnh danh sách thiết bị của Preset Combo (Khối 2):
 * chỉnh số lượng +/-, xóa/thêm món từ kho thật, chọn lịch và hiển thị tổng tiền thuê/cọc.
 */
export function ComboCustomizerPanel(props: ComboCustomizerPanelProps) {
  const {
    preset, items, extraProducts, totals, status, pickupDate, returnDate, datesSelected,
    errorMessage, conflictMessage, authPromptOpen,
    onScheduleChange, onUpdateQty, onRemoveItem, onAddExtraProduct,
    onResetPreset, onSubmitCombo, onDismissConflict, onDismissAuthPrompt,
  } = props;
  const navigate = useNavigate();
  const [selectedExtraId, setSelectedExtraId] = useState("");
  const todayStr = getTodayDateStr();
  const minReturnDate = addDaysToDateStr(pickupDate && pickupDate >= todayStr ? pickupDate : todayStr, 1);
  const isSubmitting = status === "submitting";

  const handleAddExtra = () => {
    if (!selectedExtraId) return;
    onAddExtraProduct(selectedExtraId);
    setSelectedExtraId("");
  };

  return (
    <div className="cb-panel" aria-label={`Tùy chỉnh bộ ${preset.name}`}>
      <div className="cb-panel-head">
        <div>
          <h3 className="cb-panel-title">{preset.name}</h3>
          <p className="cb-panel-sub">
            {preset.peopleLabel} · {preset.tripType} — Thêm, bớt hoặc điều chỉnh số lượng trực tiếp theo tồn kho thật.
          </p>
        </div>
        <button type="button" onClick={onResetPreset} disabled={isSubmitting} className="cb-ghost-btn">
          <Icon name="refresh" size={15} /> Đặt lại theo mẫu
        </button>
      </div>

      {/* Signature Moment 2: Dải kiểm tra độ đầy đủ bộ đồ & quy mô tải cốp */}
      <div className={`cb-kit-readiness${items.length === 0 ? " is-empty" : ""}`} aria-label="Tóm tắt cấu hình bộ đồ">
        <div className="cb-kit-readiness-item">
          <Icon name={items.length === 0 ? "alert-circle" : "check"} size={14} />
          <span>
            Sẵn kho <strong className="font-mono-num">{items.length}/{preset.slots.length}</strong> hạng mục mẫu
          </span>
        </div>
        {preset.packScale && (
          <div className="cb-kit-readiness-item">
            <Icon name="box" size={14} />
            <span>{preset.packScale}</span>
          </div>
        )}
        <div className="cb-kit-readiness-item">
          <Icon name="shield" size={14} />
          <span>Kiểm định vệ sinh & đủ phụ kiện đi kèm trước khi bàn giao</span>
        </div>
      </div>

      <div className="cb-schedule-bar">
        <div className="cb-schedule-field">
          <label htmlFor="combo-pickup-date">Ngày nhận đồ</label>
          <input
            id="combo-pickup-date"
            type="date"
            min={todayStr}
            value={pickupDate}
            onChange={(e) => onScheduleChange(e.target.value, returnDate, "pickup")}
            className="cb-date-input"
          />
        </div>
        <div className="cb-schedule-field">
          <label htmlFor="combo-return-date">Ngày trả đồ</label>
          <input
            id="combo-return-date"
            type="date"
            min={minReturnDate}
            value={returnDate}
            onChange={(e) => onScheduleChange(pickupDate, e.target.value, "return")}
            className="cb-date-input"
          />
        </div>
        <div className="cb-schedule-pill">
          <Icon name="calendar" size={15} />
          <span>{datesSelected ? `${totals.days} ngày thuê` : "Chưa chọn lịch hợp lệ"}</span>
        </div>
      </div>

      <div className="cb-panel-grid">
        <div className="cb-items-col">
          {items.length === 0 ? (
            <div className="cb-empty-inline">
              <Icon name="package" size={22} />
              <p>Chưa có thiết bị nào trong bộ combo này. Hãy chọn thêm món từ kho bên dưới hoặc đặt lại theo mẫu.</p>
            </div>
          ) : (
            <ul className="cb-item-list">
              {items.map((item) => {
                const lineRental = item.product.pricePerDay * item.qty * totals.days;
                const lineDeposit = item.product.deposit * item.qty;
                return (
                  <li key={item.product.id} className="cb-item-row">
                    <img src={resolveAssetUrl(item.product.image)} alt={item.product.name} className="cb-item-thumb" loading="lazy" />
                    <div className="cb-item-info">
                      <div className="cb-item-meta">
                        <span className="cb-item-cat">{item.product.category}</span>
                        {item.slotLabel && <span className="cb-item-slot">{item.slotLabel}</span>}
                      </div>
                      <div className="cb-item-name">{item.product.name}</div>
                      <div className="cb-item-prices">
                        <span>{fmt(item.product.pricePerDay)}/ngày</span>
                        <span>·</span>
                        <span>Cọc {fmt(item.product.deposit)}/món</span>
                        <span>·</span>
                        <span className="cb-item-stock">Còn {item.maxAvailable}</span>
                      </div>
                    </div>
                    <div className="cb-item-controls">
                      <div className="cb-qty-stepper">
                        <button type="button" aria-label={`Giảm số lượng ${item.product.name}`} disabled={isSubmitting || item.qty <= 1} onClick={() => onUpdateQty(item.product.id, -1)}>−</button>
                        <span aria-label={`Số lượng ${item.product.name}`}>{item.qty}</span>
                        <button type="button" aria-label={`Tăng số lượng ${item.product.name}`} disabled={isSubmitting || item.qty >= item.maxAvailable} onClick={() => onUpdateQty(item.product.id, 1)}>+</button>
                      </div>
                      <div className="cb-line-subtotal">
                        <strong>{fmt(lineRental)}</strong>
                        <span>Cọc {fmt(lineDeposit)}</span>
                      </div>
                      <button type="button" aria-label={`Xóa ${item.product.name} khỏi combo`} disabled={isSubmitting} onClick={() => onRemoveItem(item.product.id)} className="cb-remove-btn">
                        <Icon name="close" size={15} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {extraProducts.length > 0 && (
            <div className="cb-add-extra">
              <label htmlFor="combo-extra-select" className="cb-extra-label">Thêm thiết bị khác từ kho:</label>
              <div className="cb-extra-row">
                <select id="combo-extra-select" value={selectedExtraId} onChange={(e) => setSelectedExtraId(e.target.value)} disabled={isSubmitting} className="cb-extra-select">
                  <option value="">-- Chọn thiết bị muốn thêm --</option>
                  {extraProducts.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({fmt(p.pricePerDay)}/ngày)</option>
                  ))}
                </select>
                <button type="button" onClick={handleAddExtra} disabled={!selectedExtraId || isSubmitting} className="cb-extra-btn">+ Thêm món</button>
              </div>
            </div>
          )}
        </div>

        <aside className="cb-summary-card">
          <div className="cb-summary-heading">Phiếu ước tính chi phí</div>
          <div className="cb-summary-lines">
            <div className="cb-summary-line"><span>Số lượng thiết bị</span><strong className="font-mono-num">{totals.totalItems} món ({items.length} loại)</strong></div>
            <div className="cb-summary-line"><span>Tiền thuê ({totals.days} ngày)</span><strong className="font-mono-num">{fmt(totals.rental)}</strong></div>
            <div className="cb-summary-line"><span>Tiền cọc hoàn trả</span><strong className="font-mono-num">{fmt(totals.deposit)}</strong></div>
            <div className="cb-summary-total"><span>Tổng chi phí ban đầu</span><strong className="font-mono-num">{fmt(totals.initialTotal)}</strong></div>
          </div>
          <p className="cb-summary-note">Giá chính thức & khuyến mãi được máy chủ chốt lại khi đồng bộ vào giỏ thuê.</p>

          {errorMessage && (
            <div role="alert" className="cb-alert cb-alert--error">
              <Icon name="alert-circle" size={16} />
              <span>{errorMessage}</span>
            </div>
          )}

          {status === "added" && (
            <div role="status" className="cb-alert cb-alert--success">
              <Icon name="check" size={16} />
              <div className="cb-alert-body">
                <span>Đã thêm trọn bộ combo vào giỏ thuê thành công!</span>
                <button type="button" onClick={() => navigate("/cart")} className="cb-goto-cart-btn">Xem giỏ thuê →</button>
              </div>
            </div>
          )}

          <button type="button" disabled={isSubmitting || items.length === 0} onClick={() => { void onSubmitCombo(); }} className="cb-submit-btn">
            <Icon name="cart" size={18} />
            {isSubmitting ? "Đang thêm vào giỏ…" : "Thêm cả combo vào giỏ"}
          </button>
        </aside>
      </div>

      <ComboDialogs
        conflictOpen={status === "conflict"}
        conflictMessage={conflictMessage}
        authPromptOpen={authPromptOpen}
        onResolveConflict={(mode) => { void onSubmitCombo(mode); }}
        onDismissConflict={onDismissConflict}
        onDismissAuthPrompt={onDismissAuthPrompt}
      />
    </div>
  );
}
