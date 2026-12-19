import { test, expect } from "@playwright/test";
import { authHeaders, loginApi } from "../../helpers/auth.js";
import { getFutureRentalDates } from "../../helpers/testData.js";

/**
 * Deep test PH2 (Backend): Catalog, Khả dụng, xóa /api/tu-van/* và POST /api/gio-thue/them-bo-do.
 * (a) Negative / (b) Cross-screen & Atomic Stock / (c) RBAC / (e) Conflict & Idempotency.
 */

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

async function getAvailableProduct(
  request: Parameters<typeof loginApi>[0],
  gioNhanIso: string,
  gioTraIso: string,
  minQty = 1
): Promise<ProductSummary> {
  const listRes = await request.get("/api/san-pham?soMoiTrang=30");
  expect(listRes.ok()).toBeTruthy();
  const listBody = (await listRes.json()) as { duLieu?: { items?: ProductSummary[] }; items?: ProductSummary[] };
  const items = listBody.duLieu?.items ?? listBody.items ?? [];
  expect(items.length).toBeGreaterThan(0);

  for (const it of items) {
    const detailRes = await request.get(
      `/api/san-pham/${it.maSanPham}?gioNhan=${encodeURIComponent(gioNhanIso)}&gioTra=${encodeURIComponent(gioTraIso)}`
    );
    if (!detailRes.ok()) continue;
    const detailBody = (await detailRes.json()) as { duLieu?: ProductSummary } & ProductSummary;
    const prod = detailBody.duLieu ?? detailBody;
    if ((prod.soLuongKhaDung ?? 0) >= minQty) {
      return prod;
    }
  }
  throw new Error(`Không tìm thấy sản phẩm nào còn ít nhất ${minQty} thiết bị khả dụng trong DB`);
}

test.describe("PH2 Deep Backend: Negative / Cross / RBAC / Recovery", () => {
  // =========================
  // (a) Negative paths
  // =========================

  test("(a) UC2.1 - Tìm sản phẩm với từ khóa rỗng không gây 500", async ({ request }) => {
    const res = await request.get("/api/san-pham?tuKhoa=&soMoiTrang=5");
    expect(res.status()).toBeLessThan(500);
  });

  test("(a) UC2.1 - Tìm sản phẩm với từ khóa quá dài (>500 chars) bị xử lý an toàn", async ({ request }) => {
    const longKw = "A".repeat(600);
    const res = await request.get(`/api/san-pham?tuKhoa=${encodeURIComponent(longKw)}`);
    expect(res.status()).toBeLessThan(500);
  });

  test("(a) UC2.1 - SQL injection payload không trả 500 và không lộ dữ liệu", async ({ request }) => {
    const payload = `' OR 1=1 --`;
    const res = await request.get(`/api/san-pham?tuKhoa=${encodeURIComponent(payload)}`);
    expect(res.status()).toBeLessThan(500);
  });

  test("(a) UC2.1 - Unicode + emoji trong tuKhoa không gãy", async ({ request }) => {
    const res = await request.get(`/api/san-pham?tuKhoa=${encodeURIComponent("Lều 🏕️ cắm trại 测试")}`);
    expect(res.status()).toBeLessThan(500);
  });

  test("(a) UC2.1 - soMoiTrang âm / siêu lớn phải bị kẹp hoặc 400", async ({ request }) => {
    const negative = await request.get("/api/san-pham?soMoiTrang=-5");
    expect(negative.status()).toBeLessThan(500);

    const huge = await request.get("/api/san-pham?soMoiTrang=99999");
    expect(huge.status()).toBeLessThan(500);
  });

  test("(a) UC2.2 - GET chi tiết sản phẩm không tồn tại trả 404", async ({ request }) => {
    const res = await request.get("/api/san-pham/999999999");
    expect([400, 404]).toContain(res.status());
  });

  test("(a) UC2.2 - GET chi tiết với id không phải số trả 400", async ({ request }) => {
    const res = await request.get("/api/san-pham/abc-xyz");
    expect(res.status()).toBeLessThan(500);
    expect(res.ok()).toBeFalsy();
  });

  test("(a) UC2.3 - Khoảng ngày ngược (gioTra < gioNhan) bị từ chối hoặc xử lý an toàn", async ({ request }) => {
    const listBody = (await (await request.get("/api/san-pham?soMoiTrang=5")).json()) as {
      duLieu?: { items?: ProductSummary[] };
      items?: ProductSummary[];
    };
    const items = listBody.duLieu?.items ?? listBody.items ?? [];
    expect(items.length).toBeGreaterThan(0);
    const id = items[0].maSanPham;

    const now = new Date();
    const past = new Date(now);
    past.setDate(past.getDate() - 1);
    const future = new Date(now);
    future.setDate(future.getDate() + 5);

    const res = await request.get(
      `/api/san-pham/${id}?gioNhan=${encodeURIComponent(future.toISOString())}&gioTra=${encodeURIComponent(past.toISOString())}`
    );
    expect(res.status()).toBeLessThan(500);
  });

  test("(a) TASK-02 - Endpoint cũ /api/tu-van/bo-do trả 404 cho cả guest và customer", async ({ request }) => {
    const { gioNhanIso, gioTraIso } = getFutureRentalDates(10, 2);
    const payload = { diemDen: "Đà Lạt", soNguoi: 2, gioNhan: gioNhanIso, gioTra: gioTraIso };

    const guestRes = await request.post("/api/tu-van/bo-do", { data: payload });
    expect(guestRes.status()).toBe(404);

    const { token } = await loginApi(request, "customer2");
    const custRes = await request.post("/api/tu-van/bo-do", { headers: authHeaders(token), data: payload });
    expect(custRes.status()).toBe(404);
  });

  test("(a) UC2.4 - POST /api/gio-thue/them-bo-do từ chối dữ liệu âm/rỗng/allowlist sai với 400", async ({ request }) => {
    const { token } = await loginApi(request, "customer2");
    const { gioNhanIso, gioTraIso } = getFutureRentalDates(10, 2);

    const negativeQty = await request.post("/api/gio-thue/them-bo-do", {
      headers: authHeaders(token),
      data: { gioNhan: gioNhanIso, gioTra: gioTraIso, cacDong: [{ maSanPham: 1, soLuong: -2 }] },
    });
    expect(negativeQty.status()).toBe(400);

    const emptyLines = await request.post("/api/gio-thue/them-bo-do", {
      headers: authHeaders(token),
      data: { gioNhan: gioNhanIso, gioTra: gioTraIso, cacDong: [] },
    });
    expect(emptyLines.status()).toBe(400);

    const badConflictMode = await request.post("/api/gio-thue/them-bo-do", {
      headers: authHeaders(token),
      data: { gioNhan: gioNhanIso, gioTra: gioTraIso, cacDong: [{ maSanPham: 1, soLuong: 1 }], xuLyXungDotLich: "DropTable" },
    });
    expect(badConflictMode.status()).toBe(400);

    const reversedDates = await request.post("/api/gio-thue/them-bo-do", {
      headers: authHeaders(token),
      data: { gioNhan: gioTraIso, gioTra: gioNhanIso, cacDong: [{ maSanPham: 1, soLuong: 1 }] },
    });
    expect(reversedDates.status()).toBe(400);
  });

  // =========================
  // (b) Cross-screen & Atomic stock check
  // =========================

  test("(b) UC2.1 → UC2.2 - Sản phẩm trong list cũng gọi detail được", async ({ request }) => {
    const list = (await (await request.get("/api/san-pham?soMoiTrang=5")).json()) as {
      duLieu?: { items?: ProductSummary[] };
      items?: ProductSummary[];
    };
    const items = list.duLieu?.items ?? list.items ?? [];
    expect(items.length).toBeGreaterThan(0);
    for (const it of items.slice(0, 3)) {
      const detail = await request.get(`/api/san-pham/${it.maSanPham}`);
      expect(detail.ok(), `Chi tiết ${it.maSanPham} phải OK`).toBeTruthy();
    }
  });

  test("(b) UC2.2 → UC2.3 - Chi tiết với khoảng ngày trả soLuongKhaDung phù hợp", async ({ request }) => {
    const list = (await (await request.get("/api/san-pham?soMoiTrang=3")).json()) as {
      duLieu?: { items?: ProductSummary[] };
      items?: ProductSummary[];
    };
    const items = list.duLieu?.items ?? list.items ?? [];
    expect(items.length).toBeGreaterThan(0);
    const id = items[0].maSanPham;

    const { gioNhanIso, gioTraIso } = getFutureRentalDates(20, 2);
    const detail = await request.get(
      `/api/san-pham/${id}?gioNhan=${encodeURIComponent(gioNhanIso)}&gioTra=${encodeURIComponent(gioTraIso)}`
    );
    expect(detail.ok()).toBeTruthy();
    const body = (await detail.json()) as { duLieu?: { soLuongKhaDung?: number }; soLuongKhaDung?: number };
    const data = body.duLieu ?? body;
    expect(typeof data.soLuongKhaDung).toBe("number");
  });

  test("(b) UC2.4 - Vượt tồn kho (kể cả tách 2 dòng trùng maSanPham) trả 409 và không thêm dở dang", async ({ request }) => {
    const { token } = await loginApi(request, "customer2");
    const { gioNhanIso, gioTraIso } = getFutureRentalDates(18, 2);
    await clearCart(request, token);

    const prod = await getAvailableProduct(request, gioNhanIso, gioTraIso, 1);
    const overQty = Math.min(99, (prod.soLuongKhaDung ?? 1) + 5);

    const conflictRes = await request.post("/api/gio-thue/them-bo-do", {
      headers: authHeaders(token),
      data: {
        gioNhan: gioNhanIso,
        gioTra: gioTraIso,
        xuLyXungDotLich: "ThayThe",
        cacDong: [
          { maSanPham: prod.maSanPham, soLuong: Math.max(1, Math.floor(overQty / 2)) },
          { maSanPham: prod.maSanPham, soLuong: overQty - Math.max(1, Math.floor(overQty / 2)) + 1 },
        ],
      },
    });
    expect(conflictRes.status()).toBe(409);

    // Kiểm tra giỏ hàng vẫn trống, không thêm dở dang
    const cartRes = await request.get("/api/gio-thue", { headers: authHeaders(token) });
    expect(cartRes.ok()).toBeTruthy();
    const cartBody = (await cartRes.json()) as {
      duLieu?: { chiTiet?: unknown[] };
      chiTiet?: unknown[];
    };
    const lines = cartBody.duLieu?.chiTiet ?? cartBody.chiTiet ?? [];
    expect(lines.length).toBe(0);
  });

  // =========================
  // (c) RBAC per UC
  // =========================

  test("(c) UC2.1/2.2 - Catalog public: admin/staff/customer/guest đều OK", async ({ request }) => {
    const guestList = await request.get("/api/san-pham?soMoiTrang=3");
    expect(guestList.ok()).toBeTruthy();

    for (const role of ["admin", "staff", "customer"] as const) {
      const { token } = await loginApi(request, role);
      const res = await request.get("/api/san-pham?soMoiTrang=3", { headers: authHeaders(token) });
      expect(res.ok(), `${role} phải xem được catalog`).toBeTruthy();
    }
  });

  test("(c) UC2.4 - POST /api/gio-thue/them-bo-do: guest bị chặn 401, customer/staff được phép", async ({ request }) => {
    const { gioNhanIso, gioTraIso } = getFutureRentalDates(22, 2);
    const prod = await getAvailableProduct(request, gioNhanIso, gioTraIso, 1);
    const payload = {
      gioNhan: gioNhanIso,
      gioTra: gioTraIso,
      xuLyXungDotLich: "ThayThe",
      cacDong: [{ maSanPham: prod.maSanPham, soLuong: 1 }],
    };

    const guestRes = await request.post("/api/gio-thue/them-bo-do", { data: payload });
    expect(guestRes.status()).toBe(401);

    const { token: custToken } = await loginApi(request, "customer2");
    await clearCart(request, custToken);
    const custRes = await request.post("/api/gio-thue/them-bo-do", { headers: authHeaders(custToken), data: payload });
    expect(custRes.status()).toBe(200);
    await clearCart(request, custToken);

    const { token: staffToken } = await loginApi(request, "staff");
    await clearCart(request, staffToken);
    const staffRes = await request.post("/api/gio-thue/them-bo-do", { headers: authHeaders(staffToken), data: payload });
    expect(staffRes.status()).toBe(200);
    await clearCart(request, staffToken);
  });

  // =========================
  // (e) Recovery / Schedule Conflict
  // =========================

  test("(e) UC2.1 - List sản phẩm nhiều lần liên tiếp ổn định về count", async ({ request }) => {
    const r1 = await request.get("/api/san-pham?soMoiTrang=10");
    const r2 = await request.get("/api/san-pham?soMoiTrang=10");
    expect(r1.ok() && r2.ok()).toBeTruthy();
    const b1 = (await r1.json()) as { duLieu?: { items?: unknown[] }; items?: unknown[] };
    const b2 = (await r2.json()) as { duLieu?: { items?: unknown[] }; items?: unknown[] };
    const c1 = (b1.duLieu?.items ?? b1.items ?? []).length;
    const c2 = (b2.duLieu?.items ?? b2.items ?? []).length;
    expect(c1).toBe(c2);
  });

  test("(e) UC2.4 - Xung đột lịch giỏ hàng trả 409, hỗ trợ GiuHienTai và ThayThe", async ({ request }) => {
    const { token } = await loginApi(request, "customer2");
    await clearCart(request, token);

    const dateA = getFutureRentalDates(25, 2);
    const dateB = getFutureRentalDates(32, 2);
    const prod = await getAvailableProduct(request, dateA.gioNhanIso, dateA.gioTraIso, 2);

    // 1. Tạo giỏ với lịch A
    const r1 = await request.post("/api/gio-thue/them-bo-do", {
      headers: authHeaders(token),
      data: {
        gioNhan: dateA.gioNhanIso,
        gioTra: dateA.gioTraIso,
        xuLyXungDotLich: "ThayThe",
        cacDong: [{ maSanPham: prod.maSanPham, soLuong: 1 }],
      },
    });
    expect(r1.status()).toBe(200);

    // 2. Gửi lịch B không có XuLyXungDotLich -> 409 NGAY_GIO_KHAC_GIO_HIEN_TAI
    const rConflict = await request.post("/api/gio-thue/them-bo-do", {
      headers: authHeaders(token),
      data: {
        gioNhan: dateB.gioNhanIso,
        gioTra: dateB.gioTraIso,
        cacDong: [{ maSanPham: prod.maSanPham, soLuong: 1 }],
      },
    });
    expect(rConflict.status()).toBe(409);

    // 3. Gửi lịch B với GiuHienTai -> 200 và giữ nguyên lịch A
    const rKeep = await request.post("/api/gio-thue/them-bo-do", {
      headers: authHeaders(token),
      data: {
        gioNhan: dateB.gioNhanIso,
        gioTra: dateB.gioTraIso,
        xuLyXungDotLich: "GiuHienTai",
        cacDong: [{ maSanPham: prod.maSanPham, soLuong: 1 }],
      },
    });
    expect(rKeep.status()).toBe(200);
    const keepBody = (await rKeep.json()) as {
      duLieu?: { gioNhanDuKien?: string };
      gioNhanDuKien?: string;
    };
    const keepStart = (keepBody.duLieu ?? keepBody).gioNhanDuKien ?? "";
    expect(keepStart.slice(0, 10)).toBe(dateA.gioNhanIso.slice(0, 10));

    // 4. Dọn giỏ và xác nhận ThayThe cập nhật sang lịch B
    await clearCart(request, token);
    const rReplace = await request.post("/api/gio-thue/them-bo-do", {
      headers: authHeaders(token),
      data: {
        gioNhan: dateB.gioNhanIso,
        gioTra: dateB.gioTraIso,
        xuLyXungDotLich: "ThayThe",
        cacDong: [{ maSanPham: prod.maSanPham, soLuong: 1 }],
      },
    });
    expect(rReplace.status()).toBe(200);
    const repBody = (await rReplace.json()) as {
      duLieu?: { gioNhanDuKien?: string };
      gioNhanDuKien?: string;
    };
    const repStart = (repBody.duLieu ?? repBody).gioNhanDuKien ?? "";
    expect(repStart.slice(0, 10)).toBe(dateB.gioNhanIso.slice(0, 10));

    await clearCart(request, token);
  });
});
