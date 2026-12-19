import fs from "node:fs";
import path from "node:path";
import { test, expect, request as playwrightRequest, type BrowserContext, type Page } from "@playwright/test";
import { authHeaders, loginApi, loginUi } from "../../helpers/auth.js";
import { API_URL, APP_URL, uniqueSuffix } from "../../helpers/testData.js";

/**
 * PNG 1x1 màu xanh rừng hợp lệ để kiểm chứng upload ảnh danh mục + render naturalWidth > 0.
 */
const VALID_PNG_BUFFER = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64"
);

const REPO_ROOT = path.resolve(import.meta.dirname, "../../../..");
const VIDEO_EVIDENCE_DIR = path.join(REPO_ROOT, "tests", "evidence", "videos", "feature");
const VIDEO_EVIDENCE_FILE = path.join(VIDEO_EVIDENCE_DIR, "20261219_task01_category_product_images.webm");
const TEMP_VIDEO_DIR = path.join(REPO_ROOT, "tests", "playwright", "test-results", ".tmp-task01-video");

/**
 * Chờ toàn bộ thẻ <img> khớp selector hoàn tất tải (kể cả ảnh loading="lazy" ngoài viewport)
 * và xác nhận 100% có naturalWidth > 0.
 */
async function expectAllImagesLoaded(page: Page, selector: string, label: string): Promise<number> {
  const imgs = page.locator(selector);
  await expect(imgs.first(), `${label} phải có ít nhất 1 ảnh`).toBeVisible({ timeout: 15_000 });

  // Bỏ lazy-loading hoặc cuộn qua ảnh để trình duyệt thực sự tải tất cả thẻ <img> cần kiểm tra.
  await imgs.evaluateAll((nodes) => {
    for (const img of nodes as HTMLImageElement[]) {
      if (img.loading === "lazy") img.loading = "eager";
      img.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  });

  await expect
    .poll(
      async () => {
        const list = await imgs.evaluateAll((nodes) =>
          (nodes as HTMLImageElement[]).map((img) => ({
            src: img.getAttribute("src") ?? "",
            alt: img.alt,
            complete: img.complete,
            naturalWidth: img.naturalWidth,
          }))
        );
        return list.filter((st) => !st.complete || st.naturalWidth <= 0);
      },
      { timeout: 20_000, message: `[${label}] Vẫn còn ảnh chưa tải xong hoặc naturalWidth === 0` }
    )
    .toEqual([]);

  return imgs.count();
}

test.describe.serial("TASK-01 [P0] E2E + Video UI — Ảnh Sản phẩm & Ảnh Danh mục (Upload + URL + F5 + Landing)", () => {
  let context: BrowserContext;
  let page: Page;
  const consoleErrors: string[] = [];
  const serverErrors: string[] = [];
  const suffix = uniqueSuffix();
  const createdCatName = `Danh mục Ảnh E2E ${suffix}`;
  let createdCatId: number | null = null;

  test.beforeAll(async ({ browser }) => {
    fs.mkdirSync(VIDEO_EVIDENCE_DIR, { recursive: true });
    fs.mkdirSync(TEMP_VIDEO_DIR, { recursive: true });
    if (fs.existsSync(VIDEO_EVIDENCE_FILE)) fs.rmSync(VIDEO_EVIDENCE_FILE, { force: true });

    context = await browser.newContext({
      baseURL: APP_URL,
      viewport: { width: 1440, height: 900 },
      recordVideo: {
        dir: TEMP_VIDEO_DIR,
        size: { width: 1440, height: 900 },
      },
    });
    page = await context.newPage();

    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("response", (res) => {
      if (res.status() >= 500) serverErrors.push(`${res.status()} ${res.url()}`);
    });
  });

  test.afterAll(async () => {
    // Dọn danh mục test tạo ra trong DB để tránh làm bẩn dữ liệu seed
    if (createdCatId) {
      const apiCtx = await playwrightRequest.newContext({ baseURL: API_URL });
      try {
        const admin = await loginApi(apiCtx, "admin");
        await apiCtx.delete(`/api/danh-muc/${createdCatId}`, { headers: authHeaders(admin.token) });
      } finally {
        await apiCtx.dispose();
      }
    }

    const video = page?.video();
    await context?.close();
    if (video) {
      const srcPath = await video.path().catch(() => "");
      if (srcPath && fs.existsSync(srcPath)) {
        fs.copyFileSync(srcPath, VIDEO_EVIDENCE_FILE);
      }
    }
    expect(fs.existsSync(VIDEO_EVIDENCE_FILE), "Video bằng chứng phải được xuất ra đĩa").toBe(true);
    expect(fs.statSync(VIDEO_EVIDENCE_FILE).size, "Video bằng chứng phải > 0 bytes").toBeGreaterThan(0);
  });

  test("1. Trang /products và / hiển thị 100% ảnh sản phẩm & danh mục không vỡ (Desktop 1440x900)", async () => {
    await page.goto("/products", { waitUntil: "domcontentloaded" });
    await expect(page.getByText(/EcoFlow River 2/i).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/Combo Cắm Trại 4 Người/i).first()).toBeVisible({ timeout: 15_000 });
    const prodImgCount = await expectAllImagesLoaded(page, "main img, .cp-prod-img, img", "/products");
    expect(prodImgCount).toBeGreaterThanOrEqual(6);

    await page.goto("/", { waitUntil: "domcontentloaded" });
    const catImgCount = await expectAllImagesLoaded(page, ".lp-cat-section img.lp-cat-bg-img", "Landing categories");
    expect(catImgCount).toBeGreaterThanOrEqual(4);
  });

  test("2. Admin upload ảnh danh mục + dán URL + F5 bền vững + hiển thị trên Trang chủ", async () => {
    await loginUi(page, "admin");

    await page.getByRole("button", { name: "Danh mục" }).first().click();
    await expect(page.getByRole("button", { name: /\+ Thêm danh mục/i })).toBeVisible({ timeout: 10_000 });
    await expectAllImagesLoaded(page, ".adm-cat-thumb", "Admin CategoriesTab thumbnails");

    // Tạo danh mục mới bằng chế độ Upload file ảnh
    await page.getByRole("button", { name: /\+ Thêm danh mục/i }).click();
    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible();

    await dialog.getByLabel("Tên danh mục").fill(createdCatName);
    await dialog.getByLabel("Mô tả").fill("Kiểm thử upload ảnh danh mục TASK-01");

    const fileInput = dialog.getByLabel("Tải ảnh danh mục lên");
    await fileInput.setInputFiles({
      name: "category-e2e.png",
      mimeType: "image/png",
      buffer: VALID_PNG_BUFFER,
    });

    // Chờ URL input nhận đường dẫn /uploads/categories/... và ảnh preview tải xong
    const urlInput = dialog.getByLabel("URL hình ảnh danh mục");
    await expect(urlInput).toHaveValue(/^\/uploads\/categories\/[a-f0-9]+\.png$/, { timeout: 10_000 });
    await expectAllImagesLoaded(page, '[role="dialog"] .adm-cat-img-preview', "CategoryForm upload preview");

    await dialog.locator('button[type="submit"]').click();
    await expect(dialog).not.toBeVisible({ timeout: 10_000 });

    // Ghi nhận ID danh mục mới để afterAll dọn sạch
    const apiCtx = await playwrightRequest.newContext({ baseURL: API_URL });
    try {
      const admin = await loginApi(apiCtx, "admin");
      const listRes = await apiCtx.get("/api/danh-muc/quan-ly", { headers: authHeaders(admin.token) });
      const list = (await listRes.json()) as Array<{ maDanhMuc: number; tenDanhMuc: string; hinhAnh?: string | null }>;
      const match = list.find((c) => c.tenDanhMuc === createdCatName);
      expect(match, "Danh mục vừa tạo phải có trong DB").toBeTruthy();
      expect(match?.hinhAnh).toMatch(/^\/uploads\/categories\/[a-f0-9]+\.png$/);
      createdCatId = match!.maDanhMuc;
    } finally {
      await apiCtx.dispose();
    }

    // Tìm danh mục vừa tạo và kiểm tra thumbnail
    const searchBox = page.getByPlaceholder("Tìm kiếm tên danh mục...");
    await searchBox.fill(createdCatName);
    await expect(page.getByText(createdCatName).first()).toBeVisible({ timeout: 10_000 });
    await expectAllImagesLoaded(page, ".adm-cat-thumb", "Created category thumbnail");

    // F5 reload để xác nhận bền vững
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "Danh mục" }).first().click();
    await expect(page.getByPlaceholder("Tìm kiếm tên danh mục...")).toBeVisible({ timeout: 10_000 });
    await page.getByPlaceholder("Tìm kiếm tên danh mục...").fill(createdCatName);
    await expect(page.getByText(createdCatName).first()).toBeVisible({ timeout: 10_000 });
    await expectAllImagesLoaded(page, ".adm-cat-thumb", "Category thumbnail after F5");

    // Mở Sửa và chuyển sang chế độ dán URL (/images/categories/combo.jpg)
    await page.getByRole("button", { name: "Sửa", exact: true }).first().click();
    const editDialog = page.getByRole("dialog").first();
    await expect(editDialog).toBeVisible();

    const editUrlInput = editDialog.getByLabel("URL hình ảnh danh mục");
    await editUrlInput.fill("/images/categories/combo.jpg");
    await expectAllImagesLoaded(page, '[role="dialog"] .adm-cat-img-preview', "CategoryForm pasted URL preview");

    await editDialog.locator('button[type="submit"]').click();
    await expect(editDialog).not.toBeVisible({ timeout: 10_000 });

    // Mở Trang khách (/) và xác nhận danh mục mới hiển thị đúng ảnh mới với naturalWidth > 0
    await page.getByRole("button", { name: /Trang khách/i }).first().click();
    await expect(page.locator(".lp-cat-section")).toBeVisible({ timeout: 15_000 });
    const newCatImg = page.locator(`.lp-cat-section img.lp-cat-bg-img[alt="${createdCatName}"]`);
    await expect(newCatImg).toBeVisible({ timeout: 10_000 });
    await expect(newCatImg).toHaveAttribute("src", "/images/categories/combo.jpg");
    await expectAllImagesLoaded(page, `.lp-cat-section img.lp-cat-bg-img[alt="${createdCatName}"]`, "Landing new category img");
  });

  test("3. Kiểm tra Mobile viewport (375x812) & xác nhận 0 lỗi Console / 0 lỗi Network 5xx", async () => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expectAllImagesLoaded(page, ".lp-cat-section img.lp-cat-bg-img", "Landing categories mobile 375px");

    await page.goto("/products", { waitUntil: "domcontentloaded" });
    await expectAllImagesLoaded(page, "main img, .cp-prod-img, img", "/products mobile 375px");

    expect(consoleErrors, `Không được có lỗi Console đỏ: ${consoleErrors.join(" | ")}`).toEqual([]);
    expect(serverErrors, `Không được có lỗi Network 5xx: ${serverErrors.join(" | ")}`).toEqual([]);
  });
});
