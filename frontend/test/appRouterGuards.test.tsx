import { describe, it, expect, vi, afterEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AppContext, type AppState } from "../src/context";
import { AppRouterView } from "../src/routes/AppRouterView";
import { catalogApi, reviewApi } from "../src/services/api";
import { ApiError } from "../src/services/apiClient";
import {
  INITIAL_CATEGORIES,
  INITIAL_ORDERS,
  INITIAL_POLICIES,
  INITIAL_PRODUCTS,
} from "../src/store";

function createRouterTestState(overrides: Partial<AppState> = {}): AppState {
  return {
    role: "customer",
    selectedProductId: null,
    categories: INITIAL_CATEGORIES,
    products: INITIAL_PRODUCTS,
    suppliers: [],
    promotions: [],
    promotionUsages: [],
    equipment: [],
    orders: INITIAL_ORDERS,
    cart: [],
    importReceipts: [],
    reviews: [],
    maintenanceReceipts: [],
    staffAccounts: [],
    stockAdjustments: [],
    customers: [],
    notifications: [],
    policies: INITIAL_POLICIES,
    policyVersions: [],
    auditLogs: [],
    financialAdjustments: [],
    currentUser: null,
    pickupDate: "2026-12-22",
    returnDate: "2026-12-24",
    pickupHour: "09:00",
    returnHour: "09:00",
    newOrderId: null,
    appliedPromoCode: "",
    realApi: false,
    setRole: vi.fn(),
    setSelectedProduct: vi.fn(),
    setPickupDate: vi.fn(),
    setReturnDate: vi.fn(),
    setPickupHour: vi.fn(),
    setReturnHour: vi.fn(),
    setAppliedPromoCode: vi.fn(),
    setNewOrderId: vi.fn(),
    setNotifications: vi.fn(),
    markNotificationRead: vi.fn(),
    logout: vi.fn(),
    updateCurrentUserProfile: vi.fn(async () => ({ ok: true, message: "" })),
    changeCurrentUserPassword: vi.fn(async () => ({ ok: true, message: "" })),
    resetDemo: vi.fn(),
    getAvailable: vi.fn(() => 5),
    getDays: vi.fn(() => 2),
    hasValidRentalPeriod: vi.fn(() => true),
    ...overrides,
  } as unknown as AppState;
}

describe("AppRouterView — React Router v7 Guards & Fallback", () => {
  it("RequireCustomerAuth giữ spinner khi authLoading=true trên /orders (không đá nhầm về /login)", async () => {
    const state = createRouterTestState({ currentUser: null });
    render(
      <MemoryRouter initialEntries={["/orders"]}>
        <AppContext.Provider value={state}>
          <AppRouterView
            currentUser={null}
            authLoading={true}
            permissionNotice={null}
            dismissPermissionNotice={vi.fn()}
          />
        </AppContext.Provider>
      </MemoryRouter>
    );
    expect(screen.getByText(/Đang tải giao diện/i)).toBeInTheDocument();
  });

  it("RequireCustomerAuth đẩy khách chưa đăng nhập từ /orders sang /login", async () => {
    const state = createRouterTestState({ currentUser: null });
    render(
      <MemoryRouter initialEntries={["/orders"]}>
        <AppContext.Provider value={state}>
          <AppRouterView
            currentUser={null}
            authLoading={false}
            permissionNotice={null}
            dismissPermissionNotice={vi.fn()}
          />
        </AppContext.Provider>
      </MemoryRouter>
    );
    expect(await screen.findByRole("heading", { name: /Đăng nhập GearGo/i })).toBeInTheDocument();
  });

  it("RequireCustomerAuth cho phép khách đã đăng nhập vào /orders", async () => {
    const customer = {
      id: "KH001",
      name: "Nguyễn Văn An",
      email: "an@geargo.vn",
      phone: "0901234567",
      role: "customer" as const,
    };
    const state = createRouterTestState({ currentUser: customer });
    render(
      <MemoryRouter initialEntries={["/orders"]}>
        <AppContext.Provider value={state}>
          <AppRouterView
            currentUser={customer}
            authLoading={false}
            permissionNotice={null}
            dismissPermissionNotice={vi.fn()}
          />
        </AppContext.Provider>
      </MemoryRouter>
    );
    expect(await screen.findByRole("heading", { name: /Đơn thuê của tôi/i })).toBeInTheDocument();
  });

  it("RequireStaffAuth giữ spinner khi authLoading=true trên /staff/categories", () => {
    const state = createRouterTestState({ currentUser: null });
    render(
      <MemoryRouter initialEntries={["/staff/categories"]}>
        <AppContext.Provider value={state}>
          <AppRouterView
            currentUser={null}
            authLoading={true}
            permissionNotice={null}
            dismissPermissionNotice={vi.fn()}
          />
        </AppContext.Provider>
      </MemoryRouter>
    );
    expect(screen.getByText(/Đang tải giao diện/i)).toBeInTheDocument();
  });

  it("RequireStaffAuth chặn tài khoản customer truy cập /staff/categories và đẩy về /staff/login", async () => {
    const customer = {
      id: "KH001",
      name: "Nguyễn Văn An",
      email: "an@geargo.vn",
      phone: "0901234567",
      role: "customer" as const,
    };
    const state = createRouterTestState({ currentUser: customer });
    render(
      <MemoryRouter initialEntries={["/staff/categories"]}>
        <AppContext.Provider value={state}>
          <AppRouterView
            currentUser={customer}
            authLoading={false}
            permissionNotice={null}
            dismissPermissionNotice={vi.fn()}
          />
        </AppContext.Provider>
      </MemoryRouter>
    );
    expect(await screen.findByRole("heading", { name: /Đăng nhập Nhân viên/i })).toBeInTheDocument();
  });

  it("Route /combos hiển thị trang Combo và navbar đổi nhãn Tư vấn AI thành Combo", async () => {
    const state = createRouterTestState();
    render(
      <MemoryRouter initialEntries={["/combos"]}>
        <AppContext.Provider value={state}>
          <AppRouterView
            currentUser={null}
            authLoading={false}
            permissionNotice={null}
            dismissPermissionNotice={vi.fn()}
          />
        </AppContext.Provider>
      </MemoryRouter>
    );
    expect(await screen.findByRole("heading", { name: /Combo Dã Ngoại GearGo/i })).toBeInTheDocument();
    expect(screen.queryByText(/Tư vấn AI/i)).not.toBeInTheDocument();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("Fallback * chuyển hướng /ai-advisor cũ về trang chủ /", async () => {
    const state = createRouterTestState();
    render(
      <MemoryRouter initialEntries={["/ai-advisor"]}>
        <AppContext.Provider value={state}>
          <AppRouterView
            currentUser={null}
            authLoading={false}
            permissionNotice={null}
            dismissPermissionNotice={vi.fn()}
          />
        </AppContext.Provider>
      </MemoryRouter>
    );
    expect(await screen.findByRole("heading", { name: /Sẵn sàng cho chuyến đi/i })).toBeInTheDocument();
  });

  it("/products/:id ở realApi thoát trạng thái loading sang màn báo lỗi + Thử lại khi API lỗi mạng", async () => {
    vi.spyOn(reviewApi, "layDanhGiaSanPham").mockRejectedValue(new TypeError("Failed to fetch"));
    vi.spyOn(reviewApi, "layTongHopDiem").mockRejectedValue(new TypeError("Failed to fetch"));
    const detailSpy = vi
      .spyOn(catalogApi, "layChiTietSanPham")
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce({
        maSanPham: 1,
        maDanhMuc: 1,
        tenSanPham: "Lều Cắm Trại 4 Người Test",
        thuongHieu: "Naturehike",
        moTa: "Lều thử nghiệm phục hồi sau lỗi mạng",
        giaThueMoiNgay: 120000,
        mucCocMoiThietBi: 500000,
        giaTriBoiThuong: 2000000,
        trangThaiKinhDoanh: "DangKinhDoanh",
        soLuongKhaDung: 3,
      });

    const state = createRouterTestState({
      realApi: true,
      products: [],
      refreshCatalog: vi.fn(async () => {}),
    });

    render(
      <MemoryRouter initialEntries={["/products/1"]}>
        <AppContext.Provider value={state}>
          <AppRouterView
            currentUser={null}
            authLoading={false}
            permissionNotice={null}
            dismissPermissionNotice={vi.fn()}
          />
        </AppContext.Provider>
      </MemoryRouter>
    );

    expect(await screen.findByRole("heading", { name: /Không thể tải chi tiết sản phẩm/i })).toBeInTheDocument();
    const retryBtn = screen.getByRole("button", { name: /Thử lại/i });
    fireEvent.click(retryBtn);

    expect(await screen.findByRole("heading", { level: 1, name: /Lều Cắm Trại 4 Người Test/i })).toBeInTheDocument();
    expect(detailSpy).toHaveBeenCalledTimes(2);
  });

  it("/products/:id ở realApi hiện Không tìm thấy sản phẩm khi backend trả 404 hoặc id không hợp lệ", async () => {
    vi.spyOn(reviewApi, "layDanhGiaSanPham").mockRejectedValue(new ApiError("Not found", 404, "NOT_FOUND"));
    vi.spyOn(reviewApi, "layTongHopDiem").mockRejectedValue(new ApiError("Not found", 404, "NOT_FOUND"));
    vi.spyOn(catalogApi, "layChiTietSanPham").mockRejectedValue(new ApiError("Not found", 404, "NOT_FOUND"));

    const state = createRouterTestState({
      realApi: true,
      products: [],
      refreshCatalog: vi.fn(async () => {}),
    });

    render(
      <MemoryRouter initialEntries={["/products/999999"]}>
        <AppContext.Provider value={state}>
          <AppRouterView
            currentUser={null}
            authLoading={false}
            permissionNotice={null}
            dismissPermissionNotice={vi.fn()}
          />
        </AppContext.Provider>
      </MemoryRouter>
    );

    expect(await screen.findByRole("heading", { name: /Không tìm thấy sản phẩm/i })).toBeInTheDocument();
  });
});

