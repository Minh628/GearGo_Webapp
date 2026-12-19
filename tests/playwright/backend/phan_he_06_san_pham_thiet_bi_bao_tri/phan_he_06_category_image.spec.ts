import { test, expect } from "@playwright/test";
import { authHeaders, loginApi } from "../../helpers/auth.js";
import { API_URL, uniqueSuffix } from "../../helpers/testData.js";

/**
 * PNG 1x1 pixel hợp lệ (đủ magic bytes 89 50 4E 47 0D 0A 1A 0A + IHDR/IDAT/IEND)
 * để vừa vượt qua FileValidator 12-byte magic bytes vừa render được trong trình duyệt.
 */
const VALID_PNG_BUFFER = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64"
);

/**
 * Gửi multipart/form-data bằng Fetch API chuẩn để tránh extraHTTPHeaders "Content-Type: application/json"
 * trong playwright.config.ts đè lên boundary multipart.
 */
async function uploadMultipart(
  thuMuc: string,
  fileName: string,
  mimeType: string,
  content: Buffer,
  token?: string
): Promise<Response> {
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(content)], { type: mimeType }), fileName);
  const headers: Record<string, string> = token ? authHeaders(token) : {};
  return fetch(`${API_URL}/api/tep-tin/upload?thuMuc=${encodeURIComponent(thuMuc)}`, {
    method: "POST",
    headers,
    body: form,
  });
}

test.describe("TASK-01 [P0] — Ảnh danh mục, sửa ảnh vỡ SP & bảo mật Upload/StaticFiles (SEC-06, SEC-07)", () => {
  test("SEC-06 & SEC-07 — Admin upload PNG (201 + nosniff), Customer bị chặn (403), chặn SVG/Fake JPG (400)", async ({ request }) => {
    const admin = await loginApi(request, "admin");
    const customer = await loginApi(request, "customer");

    // 1. Chưa đăng nhập upload vào categories -> 401
    const anonRes = await uploadMultipart("categories", "anon.png", "image/png", VALID_PNG_BUFFER);
    expect(anonRes.status, "Upload ẩn danh phải bị 401").toBe(401);

    // 2. [SEC-06] Khách hàng thường upload vào categories -> 403 Forbidden (thiếu quyền DanhMuc.Quan)
    const custRes = await uploadMultipart("categories", "cust-cat.png", "image/png", VALID_PNG_BUFFER, customer.token);
    expect(custRes.status, "[SEC-06] Khách hàng thường upload thuMuc=categories phải bị 403").toBe(403);

    // 3. Admin upload file .svg giả dạng -> 400 FILE_KHONG_HOP_LE
    const svgRes = await uploadMultipart(
      "categories",
      "xss.svg",
      "image/svg+xml",
      Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
      admin.token
    );
    expect(svgRes.status, "Upload .svg phải bị 400").toBe(400);
    const svgBody = (await svgRes.json()) as { maLoi?: string; MaLoi?: string };
    expect(svgBody.maLoi ?? svgBody.MaLoi).toBe("FILE_KHONG_HOP_LE");

    // 4. Admin upload fake .jpg (nội dung text sai magic bytes) -> 400 FILE_KHONG_HOP_LE
    const fakeJpgRes = await uploadMultipart(
      "categories",
      "fake.jpg",
      "image/jpeg",
      Buffer.from("NOT_A_REAL_JPEG_CONTENT_123456"),
      admin.token
    );
    expect(fakeJpgRes.status, "Upload fake .jpg phải bị 400").toBe(400);
    const fakeBody = (await fakeJpgRes.json()) as { maLoi?: string; MaLoi?: string };
    expect(fakeBody.maLoi ?? fakeBody.MaLoi).toBe("FILE_KHONG_HOP_LE");

    // 5. Admin upload PNG hợp lệ vào thuMuc=categories -> 201 + đường dẫn /uploads/categories/<guid>.png
    const okRes = await uploadMultipart("categories", "valid-cat.png", "image/png", VALID_PNG_BUFFER, admin.token);
    expect(okRes.status, "Admin upload PNG vào categories phải trả 201").toBe(201);
    const okBody = (await okRes.json()) as { url?: string; duongDan?: string };
    const uploadedUrl = okBody.url ?? okBody.duongDan ?? "";
    expect(uploadedUrl).toMatch(/^\/uploads\/categories\/[a-f0-9]+\.png$/);

    // 6. [SEC-07] Truy cập file vừa upload dưới /uploads/ phải có header X-Content-Type-Options: nosniff
    const staticRes = await fetch(`${API_URL}${uploadedUrl}`);
    expect(staticRes.status, "Ảnh vừa upload phải truy cập được 200").toBe(200);
    expect(
      staticRes.headers.get("x-content-type-options"),
      "[SEC-07] Static file dưới /uploads/ bắt buộc có X-Content-Type-Options: nosniff"
    ).toBe("nosniff");
  });

  test("CRUD Danh mục với hinhAnh hợp lệ & chặn XSS/SSRF/Path Traversal (400 HINH_ANH_KHONG_HOP_LE)", async ({ request }) => {
    const admin = await loginApi(request, "admin");
    const suffix = uniqueSuffix();
    let createdId: number | null = null;

    try {
      // 1. Chặn các payload URL độc hại
      const maliciousUrls = [
        "javascript:alert(1)",
        "data:image/svg+xml;base64,PHN2Zy8+",
        "https://127.0.0.1/internal.png",
        "https://169.254.169.254/latest/meta-data/",
        "/images/../appsettings.json",
        "http://images.unsplash.com/insecure.jpg",
      ];
      for (const badUrl of maliciousUrls) {
        const badRes = await request.post("/api/danh-muc", {
          headers: authHeaders(admin.token),
          data: {
            tenDanhMuc: `DM Bad ${suffix}`,
            moTa: "Kiểm thử bảo mật URL",
            hinhAnh: badUrl,
            thuTuHienThi: 90,
            trangThai: "HienThi",
          },
        });
        expect(badRes.status(), `URL độc hại phải bị chặn 400: ${badUrl}`).toBe(400);
        const errBody = (await badRes.json()) as { maLoi?: string; MaLoi?: string };
        expect(errBody.maLoi ?? errBody.MaLoi).toBe("HINH_ANH_KHONG_HOP_LE");
      }

      // 2. Tạo mới với /images/categories/combo.jpg -> 201 + xuất hiện ở GET /api/danh-muc công khai
      const createRes = await request.post("/api/danh-muc", {
        headers: authHeaders(admin.token),
        data: {
          tenDanhMuc: `DM Ảnh PW ${suffix}`,
          moTa: "Kiểm thử lưu hinhAnh",
          hinhAnh: "/images/categories/combo.jpg",
          thuTuHienThi: 91,
          trangThai: "HienThi",
        },
      });
      expect(createRes.status()).toBe(201);
      const created = (await createRes.json()) as { maDanhMuc: number; hinhAnh?: string | null };
      createdId = created.maDanhMuc;
      expect(created.hinhAnh).toBe("/images/categories/combo.jpg");

      const publicRes = await request.get("/api/danh-muc");
      expect(publicRes.ok()).toBeTruthy();
      const publicBody = (await publicRes.json()) as { duLieu?: Array<{ maDanhMuc: number; hinhAnh?: string | null }> };
      const found = (publicBody.duLieu ?? []).find((d) => d.maDanhMuc === createdId);
      expect(found?.hinhAnh).toBe("/images/categories/combo.jpg");

      // 3. Cập nhật sang HTTPS public hợp lệ -> 200
      const httpsUrl = "https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?w=600";
      const updRes = await request.put(`/api/danh-muc/${createdId}`, {
        headers: authHeaders(admin.token),
        data: {
          tenDanhMuc: `DM Ảnh PW ${suffix}`,
          moTa: "Đổi sang HTTPS",
          hinhAnh: httpsUrl,
          thuTuHienThi: 91,
          trangThai: "HienThi",
        },
      });
      expect(updRes.ok()).toBeTruthy();
      const updated = (await updRes.json()) as { hinhAnh?: string | null };
      expect(updated.hinhAnh).toBe(httpsUrl);

      // 4. Xóa ảnh bằng chuỗi rỗng -> lưu về null
      const clearRes = await request.put(`/api/danh-muc/${createdId}`, {
        headers: authHeaders(admin.token),
        data: {
          tenDanhMuc: `DM Ảnh PW ${suffix}`,
          moTa: "Xóa ảnh",
          hinhAnh: "",
          thuTuHienThi: 91,
          trangThai: "HienThi",
        },
      });
      expect(clearRes.ok()).toBeTruthy();
      const cleared = (await clearRes.json()) as { hinhAnh?: string | null };
      expect(cleared.hinhAnh ?? null).toBeNull();
    } finally {
      if (createdId) {
        await request.delete(`/api/danh-muc/${createdId}`, { headers: authHeaders(admin.token) });
      }
    }
  });

  test("Seed DB sạch prefix frontend/public/ & storage.geargo.vn; SP-SAC-001 và SP-COMBO-001 trỏ đúng /images/...", async ({ request }) => {
    const prodRes = await request.get("/api/san-pham?soMoiTrang=50");
    expect(prodRes.ok()).toBeTruthy();
    const prodJson = (await prodRes.json()) as {
      duLieu?: { items?: Array<{ maSanPhamHienThi: string; hinhAnhChinh?: string; hinhAnhs?: string[] }> };
    };
    const items = prodJson.duLieu?.items ?? [];
    expect(items.length).toBeGreaterThan(0);

    for (const sp of items) {
      const urls = [sp.hinhAnhChinh, ...(sp.hinhAnhs ?? [])].filter((u): u is string => Boolean(u));
      for (const u of urls) {
        expect(u, `SP ${sp.maSanPhamHienThi} không được chứa prefix frontend/public/`).not.toContain("frontend/public/");
        expect(u, `SP ${sp.maSanPhamHienThi} không được dùng domain giả storage.geargo.vn`).not.toContain("storage.geargo.vn");
      }
    }

    const ecoFlow = items.find((s) => s.maSanPhamHienThi === "SP-SAC-001");
    expect(ecoFlow, "Phải có sản phẩm SP-SAC-001").toBeTruthy();
    expect(ecoFlow?.hinhAnhChinh).toBe("/images/products/ecoflow-river-2.jpg");

    const combo = items.find((s) => s.maSanPhamHienThi === "SP-COMBO-001");
    expect(combo, "Phải có sản phẩm SP-COMBO-001").toBeTruthy();
    expect(combo?.hinhAnhChinh).toBe("/images/categories/combo.jpg");

    const catRes = await request.get("/api/danh-muc");
    expect(catRes.ok()).toBeTruthy();
    const catJson = (await catRes.json()) as { duLieu?: Array<{ tenDanhMuc: string; hinhAnh?: string | null }> };
    const cats = catJson.duLieu ?? [];
    expect(cats.length).toBeGreaterThan(0);
    for (const cat of cats) {
      expect(cat.hinhAnh, `Danh mục seed '${cat.tenDanhMuc}' phải có hinhAnh`).toBeTruthy();
      expect(cat.hinhAnh).not.toContain("frontend/public/");
    }
  });
});
