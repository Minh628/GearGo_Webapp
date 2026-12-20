import { describe, expect, it } from "vitest";
import type { Product } from "../src/types";
import { INITIAL_PRODUCTS } from "../src/data/initialProducts";
import {
  COMBO_PRESETS,
  calculateComboTotals,
  isComboStoreProduct,
  matchProductsForPreset,
  normalizeVietnamese,
} from "../src/modules/combos/comboPresets";

function makeProduct(overrides: Partial<Product> & Pick<Product, "id" | "name" | "category">): Product {
  return {
    brand: "Naturehike",
    description: "Thiết bị dã ngoại chính hãng",
    capacity: "2-4 người",
    pricePerDay: 100000,
    deposit: 300000,
    compensation: 1000000,
    image: "/images/categories/tent.jpg",
    status: "active",
    rating: 4.8,
    reviews: 12,
    availableCount: 5,
    ...overrides,
  };
}

// Danh mục & sản phẩm mô phỏng đúng seed PostgreSQL thật của GearGo
const POSTGRES_SEED_PRODUCTS: Product[] = [
  makeProduct({
    id: "1",
    name: "Lều Cắm Trại 4 Người Naturehike P-Series",
    category: "Lều & Bạt dã ngoại",
    pricePerDay: 120000,
    deposit: 500000,
    availableCount: 3,
  }),
  makeProduct({
    id: "2",
    name: "Lều Glamping 6 Người Naturehike Village 6.0",
    category: "Lều & Bạt dã ngoại",
    pricePerDay: 280000,
    deposit: 1000000,
    availableCount: 2,
  }),
  makeProduct({
    id: "3",
    name: "Bếp Ga Dã Ngoại Gấp Gọn Kovea Spider",
    category: "Bếp & Dụng cụ nấu nướng",
    pricePerDay: 50000,
    deposit: 200000,
    availableCount: 4,
  }),
  makeProduct({
    id: "4",
    name: "Ghế Xếp Dã Ngoại Kermit Naturehike",
    category: "Bàn ghế & Đèn cắm trại",
    pricePerDay: 35000,
    deposit: 150000,
    availableCount: 6,
  }),
  makeProduct({
    id: "5",
    name: "Đèn Bão LED Vintage Dã Ngoại Barebones",
    category: "Bàn ghế & Đèn cắm trại",
    pricePerDay: 40000,
    deposit: 100000,
    availableCount: 3,
  }),
  makeProduct({
    id: "6",
    name: "Túi Ngủ Mùa Đông Naturehike Goose Down",
    category: "Túi ngủ & Đệm hơi",
    pricePerDay: 60000,
    deposit: 200000,
    availableCount: 2,
  }),
  makeProduct({
    id: "7",
    name: "Balo Trekking Osprey Atmos AG 65L",
    category: "Balo & Gậy Trekking",
    pricePerDay: 95000,
    deposit: 400000,
    availableCount: 2,
  }),
  makeProduct({
    id: "8",
    name: "Cặp Gậy Leo Núi Carbon Naturehike ST09",
    category: "Balo & Gậy Trekking",
    pricePerDay: 30000,
    deposit: 100000,
    availableCount: 4,
  }),
  makeProduct({
    id: "9",
    name: "Trạm Sạc Dự Phòng EcoFlow River 2 (256Wh)",
    category: "Phụ kiện & Năng lượng",
    pricePerDay: 180000,
    deposit: 800000,
    availableCount: 2,
  }),
  makeProduct({
    id: "10",
    name: "Combo Cắm Trại 4 Người Tiêu Chuẩn",
    category: "Combo Gia Đình",
    pricePerDay: 250000,
    deposit: 900000,
    availableCount: 2,
  }),
  makeProduct({
    id: "11",
    name: "Quạt Tích Điện Dã Ngoại Claymore V600+",
    category: "Phụ kiện & Năng lượng",
    status: "inactive",
    availableCount: 5,
  }),
];

describe("comboPresets Pure Core", () => {
  it("normalizeVietnamese bỏ dấu tiếng Việt và ký tự Đ/đ chuẩn xác", () => {
    expect(normalizeVietnamese("  Bàn ghế & Đèn cắm trại ")).toBe("ban ghe & den cam trai");
    expect(normalizeVietnamese("Lều & Bạt dã ngoại")).toBe("leu & bat da ngoai");
  });

  it("isComboStoreProduct chỉ nhận diện gói Combo đang kinh doanh cho Khối 1", () => {
    const comboProducts = POSTGRES_SEED_PRODUCTS.filter(isComboStoreProduct);
    expect(comboProducts.map((p) => p.id)).toEqual(["10"]);
  });

  it("khớp đúng đủ sản phẩm cho cả 4 preset trên bộ danh mục PostgreSQL thật, không chọn trùng", () => {
    const couple = matchProductsForPreset(COMBO_PRESETS[0], POSTGRES_SEED_PRODUCTS);
    expect(couple.map((i) => i.product.id)).toEqual(["1", "5", "3", "6"]);
    expect(couple.find((i) => i.product.id === "6")?.qty).toBe(2);

    const family = matchProductsForPreset(COMBO_PRESETS[1], POSTGRES_SEED_PRODUCTS);
    // Phân biệt đúng Ghế (4) và Đèn (5) dù cùng danh mục "Bàn ghế & Đèn cắm trại"
    expect(family.map((i) => i.product.id)).toEqual(["1", "4", "3", "5", "9"]);
    expect(new Set(family.map((i) => i.product.id)).size).toBe(family.length);

    const trekking = matchProductsForPreset(COMBO_PRESETS[2], POSTGRES_SEED_PRODUCTS);
    // Phân biệt đúng Balo (7) và Gậy (8) dù cùng danh mục "Balo & Gậy Trekking"
    expect(trekking.map((i) => i.product.id)).toEqual(["7", "8", "6", "3"]);

    const glamping = matchProductsForPreset(COMBO_PRESETS[3], POSTGRES_SEED_PRODUCTS);
    // Ưu tiên Lều Glamping 6 người (2)
    expect(glamping.map((i) => i.product.id)).toEqual(["2", "4", "5", "9", "6"]);
  });

  it("bỏ qua sản phẩm hết hàng/ngừng kinh doanh và kẹp qty theo tồn kho thực tế", () => {
    const lowStock = POSTGRES_SEED_PRODUCTS.map((p) =>
      p.id === "6" ? { ...p, availableCount: 1 } : p.id === "3" ? { ...p, availableCount: 0 } : p
    );
    const items = matchProductsForPreset(COMBO_PRESETS[0], lowStock);
    expect(items.some((i) => i.product.id === "3")).toBe(false);
    const sleeping = items.find((i) => i.product.id === "6");
    expect(sleeping?.qty).toBe(1);
    expect(sleeping?.maxAvailable).toBe(1);
  });

  it("trả mảng rỗng an toàn khi kho không có sản phẩm khả dụng", () => {
    expect(matchProductsForPreset(COMBO_PRESETS[0], [])).toEqual([]);
    const outOfStock = POSTGRES_SEED_PRODUCTS.map((p) => ({ ...p, availableCount: 0 }));
    expect(matchProductsForPreset(COMBO_PRESETS[1], outOfStock)).toEqual([]);
  });

  it("calculateComboTotals tính đúng tiền thuê 1 ngày, 3 ngày và tiền cọc không nhân theo ngày", () => {
    const items = matchProductsForPreset(COMBO_PRESETS[0], POSTGRES_SEED_PRODUCTS);
    // SP 1 (120k, cọc 500k) x1 + SP 5 (40k, cọc 100k) x1 + SP 3 (50k, cọc 200k) x1 + SP 6 (60k, cọc 200k) x2
    // Tiền thuê/ngày = 120 + 40 + 50 + 120 = 330.000; Tổng cọc = 500 + 100 + 200 + 400 = 1.200.000
    const oneDay = calculateComboTotals(items, 1);
    expect(oneDay).toEqual({
      days: 1,
      totalItems: 5,
      rental: 330000,
      deposit: 1200000,
      initialTotal: 1530000,
    });

    const threeDays = calculateComboTotals(items, 3);
    expect(threeDays).toEqual({
      days: 3,
      totalItems: 5,
      rental: 990000,
      deposit: 1200000,
      initialTotal: 2190000,
    });

    // Kẹp tối thiểu 1 ngày nếu truyền 0 hoặc số âm
    expect(calculateComboTotals(items, 0).days).toBe(1);
  });

  it("khớp đúng dữ liệu demo INITIAL_PRODUCTS: nhận danh mục Ngủ và không để slot Ghế/Gậy lấy nhầm Đèn/Balo", () => {
    const couple = matchProductsForPreset(COMBO_PRESETS[0], INITIAL_PRODUCTS, () => 4);
    expect(couple.map((i) => i.product.id)).toEqual(["P001", "P003", "P005", "P004"]);

    const family = matchProductsForPreset(COMBO_PRESETS[1], INITIAL_PRODUCTS, () => 4);
    // Không có ghế trong INITIAL_PRODUCTS → bỏ qua slot Ghế, giữ Đèn P003 cho đúng slot Đèn bão LED
    expect(family.find((i) => i.product.id === "P003")?.slotLabel).toBe("Đèn bão LED");
    expect(family.map((i) => i.product.id)).toEqual(["P001", "P005", "P003", "P007"]);

    const trekking = matchProductsForPreset(COMBO_PRESETS[2], INITIAL_PRODUCTS, () => 4);
    // Không có gậy carbon trong INITIAL_PRODUCTS → giữ đúng Balo P006, Túi ngủ P004, Bếp P005
    expect(trekking.map((i) => i.product.id)).toEqual(["P006", "P004", "P005"]);
  });
});
