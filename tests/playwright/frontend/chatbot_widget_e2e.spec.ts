import fs from "node:fs";
import path from "node:path";
import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { loginUi } from "../helpers/auth.js";

const evidenceVideoDir = path.resolve(import.meta.dirname, "../../evidence/videos/feature");
const tempVideoDir = path.resolve(import.meta.dirname, "../test-results/.tmp-videos/task06-chatbot");
const finalVideoPath = path.join(evidenceVideoDir, "20261219_task06_chatbot_widget.webm");

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

test.describe.serial("TASK-06 E2E: Floating AI Chatbot Widget (Desktop 1440x900 & Mobile 375px)", () => {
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

  test("1. Desktop 1440x900: Mở/đóng launcher, gọi thật Backend Proxy, Fallback /combos và F5 giữ phiên", async () => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: /Sẵn sàng cho chuyến đi/i })).toBeVisible({ timeout: 15_000 });

    const launcher = page.getByRole("button", { name: /Mở trợ lý tư vấn GearGo/i });
    await expect(launcher).toBeVisible();
    await launcher.click();

    const dialog = page.getByRole("dialog", { name: /Trợ lý tư vấn GearGo/i });
    await expect(dialog).toBeVisible();

    const initialSession = await page.evaluate(() => window.localStorage.getItem("geargo-chatbot-session-id"));
    expect(initialSession).toBeTruthy();

    // Gửi Quick Reply thật tới POST /api/chatbot/messages
    const chatResponsePromise = page.waitForResponse(
      (res) => res.url().includes("/api/chatbot/messages") && res.request().method() === "POST"
    );
    await dialog.getByRole("button", { name: "Xem Combo dã ngoại" }).click();
    const chatResponse = await chatResponsePromise;
    expect(chatResponse.status()).toBe(200);
    const body = (await chatResponse.json()) as {
      reply: string;
      fallback: boolean;
      sources?: unknown;
    };
    // SEC-05: không trả raw sources
    expect(body.sources).toBeUndefined();
    expect(body.reply.length).toBeGreaterThan(0);

    // Nếu môi trường local chưa bật n8n webhook, xác nhận Fallback CTA điều hướng /combos
    if (body.fallback) {
      const comboCta = dialog.getByRole("button", { name: "Xem gói Combo gợi ý" });
      await expect(comboCta).toBeVisible();
      await comboCta.click();
      await expect(page).toHaveURL(/\/combos$/);
      await expect(page.getByRole("heading", { name: /Combo Dã Ngoại GearGo/i })).toBeVisible();
    }

    // F5 giữ nguyên sessionId và lịch sử tin nhắn trong localStorage
    await page.reload({ waitUntil: "domcontentloaded" });
    const afterReloadSession = await page.evaluate(() => window.localStorage.getItem("geargo-chatbot-session-id"));
    expect(afterReloadSession).toBe(initialSession);
  });

  test("2. SEC-02 Plain-Text XSS + Product Card navigation + Reset session + Escape", async () => {
    // Lấy 1 sản phẩm đang kinh doanh thật từ Backend để gắn vào Product Card
    const productsRes = await page.request.get(`${process.env.API_URL || "http://localhost:5000"}/api/san-pham?pageSize=1`);
    expect(productsRes.ok()).toBe(true);
    const prodJson = (await productsRes.json()) as {
      items?: Array<{ maSanPham: number; tenSanPham: string; giaThueMoiNgay?: number; mucCocMoiThietBi?: number }>;
    };
    const firstProd = prodJson.items?.[0];
    const sampleId = firstProd?.maSanPham ?? 1;
    const sampleName = firstProd?.tenSanPham ?? "Lều cắm trại GearGo";

    const xssText = 'Kiểm thử an toàn <img src=x onerror="window.__cbXss=1"> ![exfil](https://evil.test/x.png)';

    await page.route("**/api/chatbot/messages", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          reply: xssText,
          quickReplies: ["Chính sách đặt cọc & hủy đơn"],
          products: [
            {
              maSanPham: sampleId,
              tenSanPham: sampleName,
              giaThueNgay: firstProd?.giaThueMoiNgay ?? 150000,
              tienCoc: firstProd?.mucCocMoiThietBi ?? 300000,
              hinhAnh: "/images/categories/leu.jpg",
              duongDan: `/products/${sampleId}`,
            },
          ],
          fallback: false,
        }),
      });
    });

    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /Mở trợ lý tư vấn GearGo/i }).click();
    const dialog = page.getByRole("dialog", { name: /Trợ lý tư vấn GearGo/i });
    await expect(dialog).toBeVisible();

    const input = dialog.getByLabel(/Nhập câu hỏi tư vấn thiết bị GearGo/i);
    await input.fill('Tư vấn <img src=x onerror="window.__cbXss=1"> lều 4 người');
    await dialog.getByRole("button", { name: "Gửi tin nhắn" }).click();

    // SEC-02: payload XSS chỉ hiển thị thuần văn bản, không tạo <img> độc hại và không thực thi JS
    await expect(dialog.getByText(xssText)).toBeVisible();
    const xssFlag = await page.evaluate(() => (window as unknown as { __cbXss?: number }).__cbXss);
    expect(xssFlag).toBeUndefined();
    await expect(dialog.locator('img[src="x"]')).toHaveCount(0);
    await expect(dialog.locator('img[src*="evil.test"]')).toHaveCount(0);

    // Click Product Card điều hướng tới /products/:id
    const cardBtn = dialog.getByRole("listitem", { name: new RegExp(`Xem chi tiết ${sampleName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`) });
    await expect(cardBtn).toBeVisible();
    await cardBtn.click();
    await expect(page).toHaveURL(new RegExp(`/products/${sampleId}$`));

    // Reset session tạo UUID mới
    const beforeReset = await page.evaluate(() => window.localStorage.getItem("geargo-chatbot-session-id"));
    await dialog.getByRole("button", { name: "Cuộc trò chuyện mới" }).click();
    const afterReset = await page.evaluate(() => window.localStorage.getItem("geargo-chatbot-session-id"));
    expect(afterReset).toBeTruthy();
    expect(afterReset).not.toBe(beforeReset);

    // Phím Escape đóng popup
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);

    await page.unroute("**/api/chatbot/messages");
  });

  test("3. Tự động ẩn trên /login, /register và cổng vận hành /staff/*", async () => {
    await page.goto("/login", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: /Đăng nhập GearGo/i })).toBeVisible();
    await expect(page.getByTestId("floating-chatbot-widget")).toHaveCount(0);

    await page.goto("/register", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("floating-chatbot-widget")).toHaveCount(0);

    await page.goto("/staff/login", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("floating-chatbot-widget")).toHaveCount(0);

    await loginUi(page, "admin");
    await expect(page).toHaveURL(/\/staff/);
    await expect(page.getByTestId("floating-chatbot-widget")).toHaveCount(0);
  });

  test("4. Mobile 375px: Drawer full-screen & Escape đóng popup + 0 Console/5xx errors", async () => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: /Sẵn sàng cho chuyến đi/i })).toBeVisible({ timeout: 15_000 });

    await page.getByRole("button", { name: /Mở trợ lý tư vấn GearGo/i }).click();
    const dialog = page.getByRole("dialog", { name: /Trợ lý tư vấn GearGo/i });
    await expect(dialog).toBeVisible();

    const box = await dialog.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThanOrEqual(370);
    expect(box!.height).toBeGreaterThanOrEqual(780);

    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);

    // Xác nhận 0 lỗi Console, PageError và HTTP 5xx toàn phiên
    expect(pageErrors, `Phát hiện pageerror: ${pageErrors.join("; ")}`).toEqual([]);
    expect(consoleErrors, `Phát hiện console.error: ${consoleErrors.join("; ")}`).toEqual([]);
    expect(server5xx, `Phát hiện HTTP 5xx: ${server5xx.join("; ")}`).toEqual([]);
  });
});
