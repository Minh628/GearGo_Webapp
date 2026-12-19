import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AppContext, type AppState } from "../src/context";
import { AppRouterView } from "../src/routes/AppRouterView";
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
});

