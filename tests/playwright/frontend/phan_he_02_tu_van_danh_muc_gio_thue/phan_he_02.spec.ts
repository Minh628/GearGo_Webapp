import fs from "node:fs";
import path from "node:path";
import { test, expect, type APIRequestContext } from "@playwright/test";
import { authHeaders, loginUi } from "../../helpers/auth.js";
import { getFutureRentalDates, TEST_ACCOUNTS } from "../../helpers/testData.js";
import { useSubsystemPage, pauseForViewer } from "../../helpers/subsystemVideo.js";

const EVIDENCE_VIDEO_PATH = path.resolve(
  import.meta.dirname,
  "../../../evidence/videos/feature/20261219_task04_combos_page.webm"
);
const SUBSYSTEM_VIDEO_PATH = path.resolve(
  import.meta.dirname,
  "../../videos/all/phan_he_02_tu_van_danh_muc_gio_thue.webm"
);

async function clearCustomerCart(
  request: APIRequestContext,
  alignSchedule?: { pickupDate: string; returnDate: string }
): Promise<void> {
  const apiBase = process.env.API_URL || "http://localhost:5000";
  const loginRes = await request.post(`${apiBase}/api/auth/dang-nhap`, {
    data: { taiKhoan: TEST_ACCOUNTS.customer.email, matKhau: TEST_ACCOUNTS.customer.password },
  });
  if (!loginRes.ok()) return;
  const loginBody = (await loginRes.json()) as { token?: string; duLieu?: { token?: string } };
  const token = loginBody.token ?? loginBody.duLieu?.token ?? "";
  if (!token) return;

  const cartRes = await request.get(`${apiBase}/api/gio-thue`, { headers: authHeaders(token) });
  if (!cartRes.ok()) return;
  const cartBody = (await cartRes.json()) as {
    chiTiet?: Array<{ maChiTietGio: number }>;
    duLieu?: { chiTiet?: Array<{ maChiTietGio: number }> };
  };
  const lines = cartBody.duLieu?.chiTiet ?? cartBody.chiTiet ?? [];
  for (const line of lines) {
    await request.delete(`${apiBase}/api/gio-thue/${line.maChiTietGio}`, { headers: authHeaders(token) });
  }
  if (alignSchedule) {
    // Đồng bộ lịch giỏ rỗng khớp với lịch lần thêm đầu tiên để test deterministic cả nhánh Happy 200 và nhánh 409
    const gioNhan = new Date(`${alignSchedule.pickupDate}T09:00:00`).toISOString();
    const gioTra = new Date(`${alignSchedule.returnDate}T09:00:00`).toISOString();
    await request.put(`${apiBase}/api/gio-thue/thoi-gian`, {
      headers: authHeaders(token),
      data: { gioNhan, gioTra },
    });
  }
}

test.describe.serial("Frontend PH2: Danh mục, Khả dụng & Màn hình Combo 2 khối (/combos)", () => {
  const getPage = useSubsystemPage("phan_he_02_tu_van_danh_muc_gio_thue");
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const server5xx: string[] = [];
  let listenersBound = false;

  const ensureErrorListeners = () => {
    if (listenersBound) return;
    const page = getPage();
    page.on("console", (msg) => {
      if (msg.type() !== "error") return;
      const text = msg.text();
      // Chấp nhận đúng lỗi mạng 409 (Conflict) chủ đích khi test nhánh xung đột lịch giỏ thuê
      if (/status of 409 \(Conflict\)/i.test(text)) return;
      consoleErrors.push(text);
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("response", (res) => {
      if (res.status() >= 500) server5xx.push(`${res.status()} ${res.url()}`);
    });
    listenersBound = true;
  };

  test.afterAll(() => {
    // Sao chép bản ghi video liền mạch của phân hệ sang thư mục evidence TASK-04
    if (fs.existsSync(SUBSYSTEM_VIDEO_PATH)) {
      fs.mkdirSync(path.dirname(EVIDENCE_VIDEO_PATH), { recursive: true });
      fs.copyFileSync(SUBSYSTEM_VIDEO_PATH, EVIDENCE_VIDEO_PATH);
    }
  });

  test("UC2.1 - Khám phá, tìm kiếm, trạng thái rỗng & lọc danh mục sản phẩm", async () => {
    ensureErrorListeners();
    const page = getPage();
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link", { name: "Thuê đồ", exact: true }).click();
    await expect(page.getByRole("heading", { name: /Tìm đồ cho chuyến đi/i })).toBeVisible();
    await pauseForViewer(page, 600);

    // Chọn khoảng ngày thuê tương lai hợp lệ (UC2.3)
    const { pickupDate, returnDate } = getFutureRentalDates(12, 2);
    const dateInputs = page.locator('input[type="date"]');
    await expect(dateInputs.nth(0)).toHaveAttribute("min", /^\d{4}-\d{2}-\d{2}$/);
    await dateInputs.nth(0).fill(pickupDate);
    await dateInputs.nth(1).fill(returnDate);
    await expect(page.getByText(/sản phẩm phù hợp/i)).toBeVisible();
    await pauseForViewer(page, 500);

    // Lọc danh mục "Combo Gia Đình" -> kiểm tra chip khác giữ nguyên -> về "Tất cả"
    await page.getByRole("button", { name: "Combo Gia Đình" }).click();
    await expect(page.getByRole("button", { name: "Phụ kiện & Năng lượng" })).toBeVisible();
    await page.getByRole("button", { name: "Tất cả" }).click();

    // Tìm kiếm từ khóa không tồn tại -> Xóa bộ lọc -> Tìm "Lều"
    const searchInput = page.getByPlaceholder("Tìm tên, thương hiệu...");
    await searchInput.fill("SanPhamKhongTonTaiXYZ");
    await expect(page.getByRole("heading", { name: /Không tìm thấy sản phẩm phù hợp/i })).toBeVisible();
    await page.getByRole("button", { name: "Xóa bộ lọc" }).first().click();
    await searchInput.fill("Lều");
    await expect(page.getByText(/Lều Cắm Trại/i).first()).toBeVisible();
    await page.getByRole("button", { name: "Xóa bộ lọc" }).first().click();
    await pauseForViewer(page, 500);
  });

  test("UC2.2 & UC2.3 - Xem chi tiết sản phẩm, kiểm tra khả dụng theo lịch & thêm vào giỏ", async () => {
    ensureErrorListeners();
    const page = getPage();
    const enabledRentBtn = page.locator("button:not([disabled])", { hasText: /\+ Thuê ngay/i }).first();
    await expect(enabledRentBtn).toBeVisible({ timeout: 15_000 });
    await enabledRentBtn.click();

    const cartBtn = page.getByRole("button", { name: /Giỏ thuê/i }).first();
    await expect(cartBtn).toBeVisible({ timeout: 10_000 });
    await cartBtn.click();
    await expect(page.getByText(/Khả dụng|Kho sẵn sàng|Giỏ thuê của bạn/i).first()).toBeVisible({ timeout: 10_000 });
    await pauseForViewer(page, 600);

    // Quay lại danh sách & mở trang chi tiết sản phẩm (UC2.2)
    await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link", { name: "Thuê đồ", exact: true }).click();
    await page.locator("img").first().click();
    await expect(page.getByRole("button", { name: /Quay lại danh sách/i })).toBeVisible();
    await pauseForViewer(page, 600);
    await page.getByRole("button", { name: /Quay lại danh sách/i }).click();
  });

  test("UC2.4 - Màn hình /combos 2 khối: ảnh thật Khối 1, tùy chỉnh Khối 2, khách vãng lai, thêm nguyên tử & xử lý 409", async ({ request }) => {
    ensureErrorListeners();
    const page = getPage();
    await clearCustomerCart(request);

    // 1. Khách vãng lai mở /combos từ navbar
    await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link", { name: "Combo", exact: true }).click();
    await expect(page).toHaveURL(/\/combos$/);
    await expect(page.getByRole("heading", { name: /Combo Dã Ngoại GearGo/i })).toBeVisible();
    await pauseForViewer(page, 600);

    // Khối 1: Gói Combo từ kho thật có ảnh tải thành công (naturalWidth > 0)
    const storeSection = page.locator('section[aria-labelledby="store-combos-heading"]');
    await expect(storeSection.getByText(/Combo Cắm Trại 4 Người Tiêu Chuẩn/i)).toBeVisible({ timeout: 15_000 });
    const storeImg = storeSection.locator("img").first();
    await expect(storeImg).toBeVisible();
    await expect.poll(async () => storeImg.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);

    // Khối 2: Chọn preset "Gia đình 4 người" và tùy chỉnh số lượng
    const familyPresetBtn = page.getByRole("listitem").filter({ hasText: "Gia đình 4 người" });
    await familyPresetBtn.click();
    await expect(familyPresetBtn).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("heading", { name: "Gia đình 4 người" })).toBeVisible();
    await pauseForViewer(page, 500);

    const increaseBtn = page.locator('button[aria-label^="Tăng số lượng"]:not([disabled])').first();
    if (await increaseBtn.isVisible().catch(() => false)) {
      await increaseBtn.click();
    }

    // Khách vãng lai bấm "Thêm cả combo vào giỏ" -> mở modal yêu cầu đăng nhập (0 gọi API ghi)
    await page.getByRole("button", { name: /Thêm cả combo vào giỏ/i }).click();
    const authDialog = page.getByRole("dialog", { name: /Đăng nhập để thêm trọn bộ vào giỏ thuê/i });
    await expect(authDialog).toBeVisible();
    await pauseForViewer(page, 600);
    await page.keyboard.press("Escape");
    await expect(authDialog).toBeHidden();

    // 2. Đăng nhập Customer, dọn sạch giỏ & đồng bộ lịch lần 1 để test nhánh 200 OK
    const { pickupDate: start1, returnDate: end1 } = getFutureRentalDates(18, 2);
    await loginUi(page, "customer");
    await clearCustomerCart(request, { pickupDate: start1, returnDate: end1 });

    await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link", { name: "Combo", exact: true }).click();
    await expect(page.getByRole("heading", { name: /Combo Dã Ngoại GearGo/i })).toBeVisible();

    await page.getByLabel("Ngày nhận đồ").fill(start1);
    await page.getByLabel("Ngày trả đồ").fill(end1);

    await page.getByRole("listitem").filter({ hasText: "Cặp đôi cuối tuần" }).click();
    await expect(page.getByRole("heading", { name: "Cặp đôi cuối tuần" })).toBeVisible();
    // Chờ khớp ít nhất 1 sản phẩm từ kho thật
    await expect(page.locator(".cb-item-row").first()).toBeVisible({ timeout: 15_000 });
    await pauseForViewer(page, 600);

    await page.getByRole("button", { name: /Thêm cả combo vào giỏ/i }).click();
    await expect(page.getByText(/Đã thêm trọn bộ combo vào giỏ thuê thành công/i)).toBeVisible({ timeout: 15_000 });
    await pauseForViewer(page, 700);

    // 3. Test nhánh 409 xung đột lịch (NGAY_GIO_KHAC_GIO_HIEN_TAI): đổi sang lịch khác & chọn preset Trekking
    const { pickupDate: start2, returnDate: end2 } = getFutureRentalDates(25, 2);
    await page.getByRole("listitem").filter({ hasText: "Trekking gọn nhẹ" }).click();
    await expect(page.getByRole("heading", { name: "Trekking gọn nhẹ" })).toBeVisible();
    await page.getByLabel("Ngày nhận đồ").fill(start2);
    await page.getByLabel("Ngày trả đồ").fill(end2);
    await pauseForViewer(page, 500);

    // Lần 1: Xung đột -> chọn "Giữ lịch giỏ hiện tại" (GiuHienTai)
    await page.getByRole("button", { name: /Thêm cả combo vào giỏ/i }).click();
    const conflictDialog = page.getByRole("dialog", { name: /Xung đột lịch thuê với giỏ hàng hiện tại/i });
    await expect(conflictDialog).toBeVisible({ timeout: 15_000 });
    await pauseForViewer(page, 600);
    await conflictDialog.getByRole("button", { name: /Giữ lịch giỏ hiện tại/i }).click();
    await expect(page.getByText(/Đã thêm trọn bộ combo vào giỏ thuê thành công/i)).toBeVisible({ timeout: 15_000 });

    // Lần 2: Đổi sang lịch thứ 3 -> Xung đột -> chọn "Thay thế lịch giỏ bằng lịch combo" (ThayThe)
    const { pickupDate: start3, returnDate: end3 } = getFutureRentalDates(32, 2);
    await page.getByLabel("Ngày nhận đồ").fill(start3);
    await page.getByLabel("Ngày trả đồ").fill(end3);
    await page.getByRole("button", { name: /Thêm cả combo vào giỏ/i }).click();
    await expect(conflictDialog).toBeVisible({ timeout: 15_000 });
    await pauseForViewer(page, 600);
    await conflictDialog.getByRole("button", { name: /Thay thế lịch giỏ bằng lịch combo/i }).click();
    await expect(page.getByText(/Đã thêm trọn bộ combo vào giỏ thuê thành công/i)).toBeVisible({ timeout: 15_000 });
    await pauseForViewer(page, 600);

    // Điều hướng sang /cart xác nhận giỏ hàng đã đồng bộ báo giá
    await page.getByRole("button", { name: /Xem giỏ thuê/i }).click();
    await expect(page).toHaveURL(/\/cart$/);
    await expect(page.getByText(/Tổng thanh toán ban đầu/i)).toBeVisible({ timeout: 20_000 });
    await pauseForViewer(page, 800);

    // Khẳng định 0 lỗi runtime trong suốt hành trình
    expect(pageErrors, `Phát hiện pageerror: ${pageErrors.join("; ")}`).toEqual([]);
    expect(consoleErrors, `Phát hiện console.error: ${consoleErrors.join("; ")}`).toEqual([]);
    expect(server5xx, `Phát hiện HTTP 5xx: ${server5xx.join("; ")}`).toEqual([]);
  });
});
