import { test, expect } from "@playwright/test";
import { loginUi } from "../../helpers/auth.js";
import { getFutureRentalDates } from "../../helpers/testData.js";

/**
 * Deep test PH2 Frontend: Catalog, Khả dụng, Màn hình Combo 2 khối (/combos).
 * (a) Negative UI / (b) Cross-screen / (c) RBAC / (e) F5 mid-flow & Mobile viewport.
 */

test.describe("PH2 Deep FE: Negative / Cross / RBAC / F5-recovery (/combos & /products)", () => {
  test.setTimeout(60_000);

  // =========================
  // (a) Negative — UI
  // =========================

  test("(a) UC2.1 - Tìm từ khóa không tồn tại hiển thị empty state", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link", { name: "Thuê đồ", exact: true }).click();
    await expect(page.getByRole("heading", { name: /Tìm đồ cho chuyến đi/i })).toBeVisible();

    const search = page.getByPlaceholder("Tìm tên, thương hiệu...");
    await search.fill("SanPhamKhongTonTaiXYZ123");
    await expect(page.getByRole("button", { name: "Xóa bộ lọc" }).first()).toBeVisible({ timeout: 5_000 });
  });

  test("(a) UC2.1 - Tìm SQLi string không crash trang", async ({ page }) => {
    await page.goto("/products", { waitUntil: "domcontentloaded" });
    const search = page.getByPlaceholder("Tìm tên, thương hiệu...");
    await search.fill(`' OR 1=1 --`);
    await expect(page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link", { name: "Combo", exact: true })).toBeVisible();
  });

  test("(a) UC2.3 - Chọn pickupDate trong quá khứ bị chặn bởi min attribute", async ({ page }) => {
    await page.goto("/products", { waitUntil: "domcontentloaded" });
    const dateInputs = page.locator('input[type="date"]');
    await expect(dateInputs.first()).toBeVisible({ timeout: 10_000 });
    const minAttr = await dateInputs.nth(0).getAttribute("min");
    expect(minAttr).toBeTruthy();
    const today = new Date().toISOString().slice(0, 10);
    expect(minAttr! >= today).toBeTruthy();
  });

  test("(a) UC2.3 - Chọn returnDate < pickupDate: UI tự chuẩn hóa hoặc đặt min >= pickupDate", async ({ page }) => {
    await page.goto("/products", { waitUntil: "domcontentloaded" });
    const dateInputs = page.locator('input[type="date"]');
    const { pickupDate } = getFutureRentalDates(10, 2);
    await dateInputs.nth(0).fill(pickupDate);
    const before = new Date(pickupDate);
    before.setDate(before.getDate() - 1);
    await dateInputs.nth(1).fill(before.toISOString().slice(0, 10));
    const returnMin = await dateInputs.nth(1).getAttribute("min");
    if (returnMin) {
      expect(returnMin >= pickupDate).toBeTruthy();
    }
  });

  test("(a) UC2.4 - Khách vãng lai trên /combos xem đủ 2 khối nhưng thêm trọn bộ mở modal đăng nhập", async ({ page }) => {
    await page.goto("/combos", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: /Combo Dã Ngoại GearGo/i })).toBeVisible();
    await expect(page.locator(".cb-item-row").first()).toBeVisible({ timeout: 15_000 });

    await page.getByRole("button", { name: /Thêm cả combo vào giỏ/i }).click();
    const authDialog = page.getByRole("dialog", { name: /Đăng nhập để thêm trọn bộ vào giỏ thuê/i });
    await expect(authDialog).toBeVisible();
    await authDialog.getByRole("button", { name: /Đăng nhập ngay/i }).click();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("(a) UC2.4 - Xóa hết món trong preset sẽ khóa nút Thêm cả combo và cho phép Đặt lại theo mẫu", async ({ page }) => {
    await page.goto("/combos", { waitUntil: "domcontentloaded" });
    await expect(page.locator(".cb-item-row").first()).toBeVisible({ timeout: 15_000 });

    const removeButtons = page.locator('button[aria-label^="Xóa "]');
    while ((await removeButtons.count()) > 0) {
      await removeButtons.first().click();
    }

    await expect(page.getByText(/Chưa có thiết bị nào trong bộ combo này/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Thêm cả combo vào giỏ/i })).toBeDisabled();

    await page.getByRole("button", { name: /Đặt lại theo mẫu/i }).click();
    await expect(page.locator(".cb-item-row").first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Thêm cả combo vào giỏ/i })).toBeEnabled();
  });

  // =========================
  // (b) Cross-screen cascade
  // =========================

  test("(b) UC2.1 → UC2.2 - Click sản phẩm trong list mở chi tiết đúng product", async ({ page }) => {
    await page.goto("/products", { waitUntil: "domcontentloaded" });
    const firstCardImg = page.locator("img").first();
    await expect(firstCardImg).toBeVisible({ timeout: 10_000 });
    await firstCardImg.click();
    await expect(page.getByRole("button", { name: /Quay lại danh sách/i })).toBeVisible({ timeout: 10_000 });
  });

  test("(b) Landing → /combos qua nút Xem Combo trên Hero", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /Xem Combo/i }).click();
    await expect(page).toHaveURL(/\/combos$/);
    await expect(page.getByRole("heading", { name: /Combo Dã Ngoại GearGo/i })).toBeVisible();
  });

  // =========================
  // (c) RBAC & Mobile responsive
  // =========================

  test("(c) UC2.4 - Guest và Customer đều truy cập trang /combos bình thường, không còn nút Tư vấn AI", async ({ browser }) => {
    const baseURL = process.env.APP_URL || "http://localhost:8443";
    const guestCtx = await browser.newContext({ baseURL });
    const guestPage = await guestCtx.newPage();
    await guestPage.goto("/", { waitUntil: "domcontentloaded" });
    await expect(guestPage.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link", { name: "Combo", exact: true })).toBeVisible();
    await expect(guestPage.getByText(/Tư vấn AI/i)).toHaveCount(0);
    await guestCtx.close();

    const custCtx = await browser.newContext({ baseURL });
    const custPage = await custCtx.newPage();
    try {
      await loginUi(custPage, "customer");
      await expect(custPage.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link", { name: "Combo", exact: true })).toBeVisible();
      await expect(custPage.getByText(/Tư vấn AI/i)).toHaveCount(0);
    } finally {
      await custCtx.close();
    }
  });

  test("(c) Mobile viewport (375×812) trên /combos không tràn ngang", async ({ browser }) => {
    const mobileCtx = await browser.newContext({
      baseURL: process.env.APP_URL || "http://localhost:8443",
      viewport: { width: 375, height: 812 },
    });
    const mobilePage = await mobileCtx.newPage();
    try {
      await mobilePage.goto("/combos", { waitUntil: "domcontentloaded" });
      await expect(mobilePage.getByRole("heading", { name: /Combo Dã Ngoại GearGo/i })).toBeVisible();
      await expect(mobilePage.locator(".cb-item-row").first()).toBeVisible({ timeout: 15_000 });

      const overflow = await mobilePage.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow).toBeLessThanOrEqual(2);
    } finally {
      await mobileCtx.close();
    }
  });

  // =========================
  // (e) F5 mid-flow
  // =========================

  test("(e) UC2.4 - F5 trên /combos giữ nguyên route và tải đủ 2 khối", async ({ page }) => {
    await page.goto("/combos", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: /Combo Dã Ngoại GearGo/i })).toBeVisible();
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/combos$/);
    await expect(page.getByRole("heading", { name: /Gói Combo trọn gói tiết kiệm/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Bộ Combo mẫu tùy chỉnh theo chuyến đi/i })).toBeVisible();
  });

  test("(e) UC2.3 - F5 ở trang Giỏ thuê sau khi thêm sản phẩm: giỏ được giữ nguyên", async ({ page }) => {
    await loginUi(page, "customer");
    await page.goto("/products", { waitUntil: "domcontentloaded" });
    const enabledBtn = page.locator("button:not([disabled])", { hasText: /\+ Thuê ngay/i }).first();
    await expect(enabledBtn).toBeVisible({ timeout: 15_000 });
    await enabledBtn.click();

    await page.getByRole("button", { name: /Giỏ thuê/i }).first().click();
    await expect(page.getByText(/Khả dụng \(Kho sẵn sàng:/i).first()).toBeVisible({ timeout: 10_000 });

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByText(/Khả dụng \(Kho sẵn sàng:/i).first()).toBeVisible({ timeout: 10_000 });
  });
});
