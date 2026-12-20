import type { Product } from "../../types";
export { COMBO_PRESETS } from "./comboPresetData";

export interface PresetSlot {
  id: string;
  label: string;
  categoryKeywords: string[];
  nameKeywords?: string[];
  /** Bắt buộc khớp tên khi nhiều loại thiết bị dùng chung danh mục (tránh slot Ghế lấy nhầm Đèn khi kho thiếu Ghế) */
  requireNameMatch?: boolean;
  defaultQty: number;
}

export interface PresetCombo {
  id: string;
  name: string;
  badge: string;
  peopleLabel: string;
  tripType: string;
  /** Quy mô đóng gói & tải trọng tham khảo cho khách chọn phương tiện di chuyển */
  packScale?: string;
  summary: string;
  highlight: string;
  recommendedDays: number;
  slots: PresetSlot[];
}

export interface ComboDraftItem {
  product: Product;
  qty: number;
  maxAvailable: number;
  slotLabel?: string;
}

export interface ComboTotals {
  days: number;
  totalItems: number;
  rental: number;
  deposit: number;
  initialTotal: number;
}

/**
 * Chuẩn hóa chuỗi tiếng Việt về chữ thường không dấu để so khớp linh hoạt với tên danh mục PostgreSQL.
 */
export function normalizeVietnamese(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Nhận diện các sản phẩm là gói Combo trọn bộ bán sẵn trong kho (Khối 1).
 */
export function isComboStoreProduct(product: Product): boolean {
  if (product.status !== "active") return false;
  return (
    normalizeVietnamese(product.category || "").includes("combo") ||
    normalizeVietnamese(product.name || "").includes("combo")
  );
}

function matchesAnyKeyword(textNorm: string, keywords: string[]): boolean {
  return keywords.some((kw) => {
    const kwNorm = normalizeVietnamese(kw);
    return kwNorm.length > 0 && textNorm.includes(kwNorm);
  });
}

/**
 * Khớp từng slot của PresetCombo với danh sách sản phẩm thật trong kho (PostgreSQL hoặc mock).
 * Chỉ chọn sản phẩm đang kinh doanh và khả dụng > 0; tránh chọn trùng 1 sản phẩm ở 2 slot.
 */
export function matchProductsForPreset(
  preset: PresetCombo,
  products: readonly Product[],
  getAvailable?: (product: Product) => number
): ComboDraftItem[] {
  const resolveAvail = (p: Product): number => {
    const raw = getAvailable ? getAvailable(p) : (p.availableCount ?? 0);
    return Number.isFinite(raw) ? Math.max(0, Math.floor(raw)) : 0;
  };

  // Loại bỏ sản phẩm ngừng kinh doanh, hết hàng hoặc bản thân là gói combo tổng hợp
  const candidates = products
    .filter((p) => p.status === "active" && !isComboStoreProduct(p))
    .map((product) => ({
      product,
      avail: resolveAvail(product),
      catNorm: normalizeVietnamese(product.category || ""),
      nameNorm: normalizeVietnamese(product.name || ""),
    }))
    .filter((entry) => entry.avail > 0);

  const usedIds = new Set<string>();
  const result: ComboDraftItem[] = [];

  for (const slot of preset.slots) {
    const catMatched = candidates.filter(
      (c) => !usedIds.has(c.product.id) && matchesAnyKeyword(c.catNorm, slot.categoryKeywords)
    );
    if (catMatched.length === 0) continue;

    // Ưu tiên sản phẩm khớp cả tên để phân biệt Ghế vs Đèn trong cùng danh mục "Bàn ghế & Đèn cắm trại".
    // Nếu slot bật requireNameMatch thì bỏ qua thay vì lấy nhầm món khác loại (VD: lấy Đèn vào slot Ghế).
    const nameMatched = slot.nameKeywords?.length
      ? catMatched.find((c) => matchesAnyKeyword(c.nameNorm, slot.nameKeywords!))
      : undefined;
    const picked = nameMatched ?? (slot.requireNameMatch ? undefined : catMatched[0]);
    if (!picked) continue;

    usedIds.add(picked.product.id);
    const maxCap = Math.min(99, picked.avail);
    result.push({
      product: picked.product,
      qty: Math.max(1, Math.min(slot.defaultQty, maxCap)),
      maxAvailable: maxCap,
      slotLabel: slot.label,
    });
  }

  return result;
}

/**
 * Tính tổng tiền thuê, tiền cọc và tổng thanh toán ban đầu theo số ngày thuê.
 * Luôn kẹp tối thiểu 1 ngày và 1 sản phẩm/dòng để đảm bảo bất biến tính tiền.
 */
export function calculateComboTotals(items: readonly ComboDraftItem[], days: number): ComboTotals {
  const safeDays = Math.max(1, Math.floor(Number.isFinite(days) ? days : 1));
  let totalItems = 0;
  let rental = 0;
  let deposit = 0;

  for (const item of items) {
    const safeQty = Math.max(1, Math.floor(Number.isFinite(item.qty) ? item.qty : 1));
    totalItems += safeQty;
    rental += Math.round(item.product.pricePerDay) * safeQty * safeDays;
    deposit += Math.round(item.product.deposit) * safeQty;
  }

  return { days: safeDays, totalItems, rental, deposit, initialTotal: rental + deposit };
}
