import { test, expect } from "@playwright/test";
import { authHeaders, loginApi } from "../../helpers/auth.js";
import { getFutureRentalDates } from "../../helpers/testData.js";

interface ProductSummary {
  maSanPham: number;
  soLuongKhaDung?: number;
}

async function clearCart(request: Parameters<typeof loginApi>[0], token: string) {
  const res = await request.get("/api/gio-thue", { headers: authHeaders(token) });
  if (!res.ok()) return;
  const body = (await res.json()) as {
    duLieu?: { chiTiet?: Array<{ maChiTietGio: number }> };
    chiTiet?: Array<{ maChiTietGio: number }>;
  };
  const items = body.duLieu?.chiTiet ?? body.chiTiet ?? [];
  for (const item of items) {
    await request.delete(`/api/gio-thue/${item.maChiTietGio}`, { headers: authHeaders(token) });
  }
}

async function pickAvailableProducts(
  request: Parameters<typeof loginApi>[0],
  gioNhanIso: string,
  gioTraIso: string,
  minQty = 1
): Promise<ProductSummary[]> {
  const listRes = await request.get("/api/san-pham?soMoiTrang=30");
  expect(listRes.ok()).toBeTruthy();
  const listBody = (await listRes.json()) as { duLieu?: { items?: ProductSummary[] }; items?: ProductSummary[] };
  const items = listBody.duLieu?.items ?? listBody.items ?? [];
  expect(items.length).toBeGreaterThan(0);

  const available: ProductSummary[] = [];
  for (const item of items.slice(0, 12)) {
    const detailRes = await request.get(
      `/api/san-pham/${item.maSanPham}?gioNhan=${encodeURIComponent(gioNhanIso)}&gioTra=${encodeURIComponent(gioTraIso)}`
    );
    if (!detailRes.ok()) continue;
    const detailBody = (await detailRes.json()) as { duLieu?: ProductSummary } & ProductSummary;
    const prod = detailBody.duLieu ?? detailBody;
    if ((prod.soLuongKhaDung ?? 0) >= minQty) {
      available.push(prod);
      if (available.length >= 2) break;
    }
  }
  return available;
}

test.describe("Phân hệ 2: Tìm kiếm, Khả dụng & Thêm bộ đồ vào giỏ thuê (UC2.1 - UC2.4)", () => {
  test("UC2.1 - Tìm kiếm và lọc sản phẩm + danh mục công khai", async ({ request }) => {
    const catRes = await request.get("/api/danh-muc");
    expect(catRes.ok()).toBeTruthy();

    const prodRes = await request.get("/api/san-pham?soMoiTrang=50");
    expect(prodRes.ok()).toBeTruthy();
    const body = (await prodRes.json()) as { duLieu?: { items?: unknown[] }; items?: unknown[] };
    const items = body.duLieu?.items ?? body.items ?? [];
    expect(items.length).toBeGreaterThan(0);

    const searchRes = await request.get("/api/san-pham?tuKhoa=L%E1%BB%81u");
    expect(searchRes.ok()).toBeTruthy();
  });

  test("UC2.2 & UC2.3 - Xem chi tiết sản phẩm và kiểm tra khả dụng theo khoảng ngày", async ({ request }) => {
    const listRes = await request.get("/api/san-pham?soMoiTrang=10");
    const listBody = (await listRes.json()) as { duLieu?: { items?: ProductSummary[] }; items?: ProductSummary[] };
    const items = listBody.duLieu?.items ?? listBody.items ?? [];
    expect(items.length).toBeGreaterThan(0);
    const spId = items[0].maSanPham;

    const { gioNhanIso, gioTraIso } = getFutureRentalDates(6, 2);
    const detailRes = await request.get(
      `/api/san-pham/${spId}?gioNhan=${encodeURIComponent(gioNhanIso)}&gioTra=${encodeURIComponent(gioTraIso)}`
    );
    expect(detailRes.ok()).toBeTruthy();
    const detailBody = (await detailRes.json()) as { duLieu?: ProductSummary } & ProductSummary;
    const prod = detailBody.duLieu ?? detailBody;
    expect(prod.maSanPham).toBe(spId);
  });

  test("TASK-02 - Các endpoint Tư vấn AI cũ (/api/tu-van/*) đã bị xóa và trả 404", async ({ request }) => {
    const { token } = await loginApi(request, "customer2");
    const { gioNhanIso, gioTraIso } = getFutureRentalDates(14, 2);

    const resBoDo = await request.post("/api/tu-van/bo-do", {
      headers: authHeaders(token),
      data: { diemDen: "Đà Lạt", soNguoi: 2, gioNhan: gioNhanIso, gioTra: gioTraIso },
    });
    expect(resBoDo.status()).toBe(404);

    const resKiemTra = await request.post("/api/tu-van/bo-do/kiem-tra", {
      headers: authHeaders(token),
      data: { diemDen: "Đà Lạt", soNguoi: 2, gioNhan: gioNhanIso, gioTra: gioTraIso },
    });
    expect(resKiemTra.status()).toBe(404);

    const resThemCu = await request.post("/api/tu-van/bo-do/them-vao-gio", {
      headers: authHeaders(token),
      data: { cacDong: [{ maSanPham: 1, soLuong: 1 }] },
    });
    expect(resThemCu.status()).toBe(404);
  });

  test("UC2.4 - POST /api/gio-thue/them-bo-do thêm trọn bộ đồ khả dụng vào giỏ thuê", async ({ request }) => {
    const { token } = await loginApi(request, "customer2");
    const { gioNhanIso, gioTraIso } = getFutureRentalDates(14, 2);
    await clearCart(request, token);

    const available = await pickAvailableProducts(request, gioNhanIso, gioTraIso, 1);
    expect(available.length).toBeGreaterThan(0);

    const addRes = await request.post("/api/gio-thue/them-bo-do", {
      headers: authHeaders(token),
      data: {
        gioNhan: gioNhanIso,
        gioTra: gioTraIso,
        cacDong: available.map((p) => ({ maSanPham: p.maSanPham, soLuong: 1 })),
        xuLyXungDotLich: "ThayThe",
      },
    });
    expect(addRes.status()).toBe(200);

    const body = (await addRes.json()) as {
      duLieu?: { chiTiet?: Array<{ maSanPham: number; soLuong: number }>; baoGia?: { tongTienThueTruocGiam: number } };
      chiTiet?: Array<{ maSanPham: number; soLuong: number }>;
      baoGia?: { tongTienThueTruocGiam: number };
    };
    const cart = body.duLieu ?? body;
    expect((cart.chiTiet ?? []).length).toBe(available.length);
    expect(cart.baoGia?.tongTienThueTruocGiam ?? 0).toBeGreaterThan(0);

    await clearCart(request, token);
  });
});
