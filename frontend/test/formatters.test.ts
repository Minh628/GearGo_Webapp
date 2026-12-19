import { describe, it, expect } from "vitest";
import { fmt, resolveAssetUrl } from "../src/utils/formatters";
import { mapDanhMucToCategory } from "../src/services/mappers/catalogEquipmentMapper";
import { statusColors } from "../src/utils/statusColors";

describe("formatters & statusColors", () => {
  it("định dạng tiền tệ VNĐ chính xác", () => {
    expect(fmt(0)).toBe("0đ");
    expect(fmt(null)).toBe("0đ");
    expect(fmt(undefined)).toBe("0đ");
    expect(fmt(150000)).toBe("150.000đ");
  });

  it("có đầy đủ màu cho các trạng thái đơn chính", () => {
    expect(statusColors["Chờ thanh toán"]).toBeDefined();
    expect(statusColors["Đang thuê"]).toBeDefined();
    expect(statusColors["Hoàn tất"]).toBeDefined();
    expect(statusColors["Khách hủy"]).toBeDefined();
  });

  it("resolveAssetUrl chặn javascript:/data: và giữ nguyên /images/...", () => {
    expect(resolveAssetUrl("javascript:alert(1)")).toBe("");
    expect(resolveAssetUrl("  java\tscript:alert(1)")).toBe("");
    expect(resolveAssetUrl("data:image/svg+xml;base64,PHN2Zy8+")).toBe("");
    expect(resolveAssetUrl("file:///etc/passwd")).toBe("");
    expect(resolveAssetUrl("/images/categories/tent.jpg")).toBe("/images/categories/tent.jpg");
    expect(resolveAssetUrl("frontend/public/images/products/ecoflow-river-2.jpg")).toBe(
      "/images/products/ecoflow-river-2.jpg"
    );
  });

  it("mapDanhMucToCategory ánh xạ hinhAnh sang image và lọc URL độc hại", () => {
    const valid = mapDanhMucToCategory({
      maDanhMuc: 1,
      tenDanhMuc: "Lều trại",
      thuTuHienThi: 1,
      trangThai: "HienThi",
      hinhAnh: "/images/categories/tent.jpg",
    });
    expect(valid.image).toBe("/images/categories/tent.jpg");

    const xss = mapDanhMucToCategory({
      maDanhMuc: 2,
      tenDanhMuc: "XSS",
      thuTuHienThi: 2,
      trangThai: "HienThi",
      hinhAnh: "javascript:alert(1)",
    });
    expect(xss.image).toBeUndefined();
  });
});
