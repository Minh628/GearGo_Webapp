import fs from "node:fs";
import path from "node:path";
import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { loginUi } from "../helpers/auth.js";

const evidenceVideoDir = path.resolve(import.meta.dirname, "../../evidence/videos/refactor");
const tempVideoDir = path.resolve(import.meta.dirname, "../test-results/.tmp-videos/task03-router-v7");
const finalVideoPath = path.join(evidenceVideoDir, "20261219_task03_react_router_v7.webm");

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

test.describe.serial("TASK-03 E2E: React Router v7 Declarative Mode, Route Guards & F5 Persistence", () => {
  let context: BrowserContext;
  let page: Page;
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const server5xx: string[] = [];

  test.beforeAll(async ({ browser }) => {
    ensureDir(evidenceVideoDir);
    ensureDir(tempVideoDir);

    context = await browser.newContext({
      baseURL: process.env.APP_URL || "http://localhost:8443",
      viewport: { width: 1440, height: 900 },
      recordVideo: {
        dir: tempVideoDir,
        size: { width: 1440, height: 900 },
      },
    });
    page = await context.newPage();

    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });
    page.on("response", (res) => {
      if (res.status() >= 500) {
        server5xx.push(`${res.status()} ${res.url()}`);
      }
    });
  });

  test.afterAll(async () => {
    const video = page?.video();
    await context?.close();

    if (video) {
      const srcPath = await video.path().catch(() => "");
      if (srcPath && fs.existsSync(srcPath)) {
        fs.copyFileSync(srcPath, finalVideoPath);
      }
    }
  });

  test("1. Điều hướng công khai /, /combos, /products, /products/:id, F5 bền vững và /ai-advisor fallback về /", async () => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: /Sẵn sàng cho chuyến đi/i })).toBeVisible({ timeout: 15_000 });

    // Navbar đã đổi Tư vấn AI -> Combo (/combos)
    const nav = page.getByRole("navigation", { name: "Điều hướng chính" });
    await expect(nav.getByRole("link", { name: "Combo", exact: true })).toBeVisible();
    await expect(nav.getByText(/Tư vấn AI/i)).toHaveCount(0);

    // Điều hướng sang /combos và F5 giữ nguyên
    await nav.getByRole("link", { name: "Combo", exact: true }).click();
    await expect(page).toHaveURL(/\/combos$/);
    await expect(page.getByRole("heading", { name: /Combo Dã Ngoại GearGo/i })).toBeVisible();

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/combos$/);
    await expect(page.getByRole("heading", { name: /Combo Dã Ngoại GearGo/i })).toBeVisible();

    // Điều hướng sang /products -> mở chi tiết /products/:id -> F5 bền vững -> quay lại /products
    await nav.getByRole("link", { name: "Thuê đồ", exact: true }).click();
    await expect(page).toHaveURL(/\/products$/);
    await expect(page.getByRole("heading", { name: /Tìm đồ cho chuyến đi/i })).toBeVisible({ timeout: 15_000 });

    const firstProductBtn = page.getByRole("button", { name: /^Xem chi tiết / }).first();
    await expect(firstProductBtn).toBeVisible({ timeout: 15_000 });
    await firstProductBtn.click();

    await expect(page).toHaveURL(/\/products\/.+/);
    const detailHeading = page.getByRole("heading", { level: 1 });
    await expect(detailHeading).toBeVisible({ timeout: 15_000 });
    const productTitle = (await detailHeading.textContent())?.trim() ?? "";
    expect(productTitle.length).toBeGreaterThan(0);

    // F5 trực tiếp trên /products/:id phải giữ nguyên sản phẩm đang xem
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/products\/.+/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(productTitle, { timeout: 15_000 });

    // Quay lại danh sách
    await page.getByRole("button", { name: /Quay lại danh sách/i }).click();
    await expect(page).toHaveURL(/\/products$/);

    // URL cũ /ai-advisor phải fallback về /
    await page.goto("/ai-advisor", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { name: /Sẵn sàng cho chuyến đi/i })).toBeVisible();
  });

  test("2. RequireCustomerAuth: chưa login vào /orders -> /login; đăng nhập khách -> /orders F5 bền vững", async () => {
    await page.goto("/orders", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { name: /Đăng nhập GearGo/i })).toBeVisible();

    await loginUi(page, "customer");

    const nav = page.getByRole("navigation", { name: "Điều hướng chính" });
    await nav.getByRole("link", { name: "Đơn thuê", exact: true }).click();
    await expect(page).toHaveURL(/\/orders$/);
    await expect(page.getByRole("heading", { name: /Đơn thuê của tôi/i })).toBeVisible({ timeout: 15_000 });

    // F5 trực tiếp trên /orders phải đợi authLoading và giữ nguyên /orders
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/orders$/);
    await expect(page.getByRole("heading", { name: /Đơn thuê của tôi/i })).toBeVisible({ timeout: 15_000 });
  });

  test("3. RequireStaffAuth: khách thường vào /staff/categories -> /staff/login; Admin vào /staff/categories F5 bền vững", async () => {
    // Tài khoản khách hiện tại không được phép vào cổng vận hành
    await page.goto("/staff/categories", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/staff\/login$/);
    await expect(page.getByRole("heading", { name: /Đăng nhập Nhân viên/i })).toBeVisible();

    // Đăng nhập Admin tại cổng /staff/login
    await loginUi(page, "admin");
    await expect(page).toHaveURL(/\/staff/);

    // Chuyển sang tab Danh mục (/staff/categories) và F5 trực tiếp
    await page.goto("/staff/categories", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/staff\/categories$/);
    await expect(page.getByRole("heading", { name: /Danh mục/i }).first()).toBeVisible({ timeout: 15_000 });

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/staff\/categories$/);
    await expect(page.getByRole("heading", { name: /Danh mục/i }).first()).toBeVisible({ timeout: 15_000 });

    // Xác nhận 0 lỗi Console/PageError/HTTP 5xx trong toàn bộ kịch bản
    expect(pageErrors, `Phát hiện pageerror: ${pageErrors.join("; ")}`).toEqual([]);
    expect(consoleErrors, `Phát hiện console.error: ${consoleErrors.join("; ")}`).toEqual([]);
    expect(server5xx, `Phát hiện HTTP 5xx: ${server5xx.join("; ")}`).toEqual([]);
  });

  test("4. Mobile viewport (375×812): drawer di động hiển thị Combo và điều hướng /combos mượt", async ({ browser }) => {
    const mobileCtx = await browser.newContext({
      baseURL: process.env.APP_URL || "http://localhost:8443",
      viewport: { width: 375, height: 812 },
    });
    const mobilePage = await mobileCtx.newPage();
    const mobileErrors: string[] = [];
    mobilePage.on("pageerror", (err) => mobileErrors.push(err.message));

    await mobilePage.goto("/", { waitUntil: "domcontentloaded" });
    await mobilePage.getByRole("button", { name: "Mở menu" }).click();

    const drawer = mobilePage.getByLabel("Thanh menu di động");
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole("link", { name: "Combo", exact: true })).toBeVisible();
    await expect(drawer.getByText(/Tư vấn AI/i)).toHaveCount(0);

    await drawer.getByRole("link", { name: "Combo", exact: true }).click();
    await expect(mobilePage).toHaveURL(/\/combos$/);
    await expect(mobilePage.getByRole("heading", { name: /Combo Dã Ngoại GearGo/i })).toBeVisible();
    expect(mobileErrors).toEqual([]);

    await mobileCtx.close();
  });
});
