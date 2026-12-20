import { lazy, Suspense, useEffect } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router";
import type { CurrentUserProfile } from "../hooks/useAppStoreState";
import { PermissionsProvider } from "../features/permissions/PermissionsContext";
import { PublicLayout, AuthLayout } from "../layouts";
import Icon from "../components/Icon";

// Tách bundle theo từng khu vực giao diện để giảm kích thước tải ban đầu
const LandingView = lazy(() => import("../modules/marketing/LandingView"));
const ProductsView = lazy(() => import("../modules/catalog/ProductsView"));
const CombosView = lazy(() => import("../modules/combos/CombosView"));
const CartView = lazy(() =>
  import("../modules/orders/CartView").then((m) => ({ default: m.CartView }))
);
const CheckoutView = lazy(() =>
  import("../modules/orders/CheckoutView").then((m) => ({ default: m.CheckoutView }))
);
const OrderConfirmedView = lazy(() =>
  import("../modules/orders/OrderConfirmedView").then((m) => ({ default: m.OrderConfirmedView }))
);
const MyOrdersView = lazy(() =>
  import("../modules/orders/MyOrdersView").then((m) => ({ default: m.MyOrdersView }))
);
const ProfileView = lazy(() =>
  import("../modules/auth/ProfileView").then((m) => ({ default: m.ProfileView }))
);
const WorkspaceView = lazy(() => import("../views/WorkspaceView"));
const LoginView = lazy(() =>
  import("../modules/auth/AuthViews").then((m) => ({ default: m.LoginView }))
);
const RegisterView = lazy(() =>
  import("../modules/auth/AuthViews").then((m) => ({ default: m.RegisterView }))
);
const ForgotPasswordView = lazy(() =>
  import("../modules/auth/AuthViews").then((m) => ({ default: m.ForgotPasswordView }))
);

function RouteLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-[40vh] flex items-center justify-center text-sm text-[var(--color-sage)]"
    >
      Đang tải giao diện…
    </div>
  );
}

interface GuardProps {
  currentUser: CurrentUserProfile | null;
  authLoading: boolean;
}

/**
 * Bảo vệ các route khách hàng yêu cầu đăng nhập (/orders, /my-orders, /profile).
 * Đợi authLoading hoàn tất để tránh đá nhầm người dùng đã đăng nhập khi F5 trực tiếp URL.
 */
function RequireCustomerAuth({ currentUser, authLoading }: GuardProps) {
  const location = useLocation();
  if (authLoading) return <RouteLoadingFallback />;
  if (!currentUser) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  return <Outlet />;
}

/**
 * Bảo vệ cổng vận hành nội bộ (/staff/*, /admin/*) và nạp PermissionsProvider cho nhân viên/quản trị.
 * Đợi authLoading hoàn tất để F5 trực tiếp /staff/:tab giữ nguyên phiên làm việc.
 */
function RequireStaffAuth({ currentUser, authLoading }: GuardProps) {
  const location = useLocation();
  if (authLoading) return <RouteLoadingFallback />;
  if (!currentUser || currentUser.role === "customer") {
    return <Navigate to="/staff/login" state={{ from: location }} replace />;
  }
  const userId = currentUser.id ?? currentUser.email ?? currentUser.username ?? "session";
  return (
    <PermissionsProvider userId={userId}>
      <Outlet />
    </PermissionsProvider>
  );
}

export interface AppRouterViewProps {
  currentUser: CurrentUserProfile | null;
  authLoading: boolean;
  permissionNotice: string | null;
  dismissPermissionNotice: () => void;
}

/**
 * Cây route Declarative Mode của React Router v7 cho toàn bộ ứng dụng GearGo.
 */
export function AppRouterView({
  currentUser,
  authLoading,
  permissionNotice,
  dismissPermissionNotice,
}: AppRouterViewProps) {
  const { pathname } = useLocation();

  // Luôn cuộn về đầu trang khi chuyển tuyến đường (bỏ qua môi trường jsdom không hỗ trợ scrollTo)
  useEffect(() => {
    if (typeof window !== "undefined" && !/jsdom/i.test(window.navigator?.userAgent ?? "")) {
      window.scrollTo(0, 0);
    }
  }, [pathname]);

  return (
    <>
      {permissionNotice && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-[60] max-w-md rounded-[var(--radius-panel)] border border-[var(--line-ink)] bg-[var(--bg-paper)] p-4 text-[var(--ink-primary)] flex items-start gap-3"
        >
          <Icon name="alert-circle" className="w-5 h-5 text-[var(--accent-cobalt)] shrink-0 mt-0.5" />
          <div className="flex-1 text-sm leading-relaxed">{permissionNotice}</div>
          <button
            type="button"
            onClick={dismissPermissionNotice}
            className="text-xs font-medium px-2.5 py-1 rounded-[var(--radius-control)] border border-[var(--line-hair)] hover:bg-[var(--bg-stone)] text-[var(--ink-secondary)] cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}

      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          {/* Nhóm trang xác thực */}
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<LoginView key="customer-login" portal="customer" />} />
            <Route path="/staff/login" element={<LoginView key="staff-login" portal="staff" />} />
            <Route path="/admin/login" element={<LoginView key="staff-login" portal="staff" />} />
            <Route path="/register" element={<RegisterView />} />
            <Route path="/forgot-password" element={<ForgotPasswordView />} />
          </Route>

          {/* Nhóm cổng vận hành nhân viên & quản trị */}
          <Route element={<RequireStaffAuth currentUser={currentUser} authLoading={authLoading} />}>
            <Route path="/staff" element={<WorkspaceView />} />
            <Route path="/staff/:tab" element={<WorkspaceView />} />
            <Route path="/admin" element={<WorkspaceView />} />
            <Route path="/admin/:tab" element={<WorkspaceView />} />
            <Route path="/workspace" element={<Navigate to="/staff" replace />} />
          </Route>

          {/* Nhóm giao diện công khai & khách hàng */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<LandingView />} />
            <Route path="/products" element={<ProductsView />} />
            <Route path="/products/:id" element={<ProductsView />} />
            <Route path="/combos" element={<CombosView />} />
            <Route path="/cart" element={<CartView />} />
            <Route path="/checkout" element={<CheckoutView />} />
            <Route path="/order-confirmed" element={<OrderConfirmedView />} />

            <Route element={<RequireCustomerAuth currentUser={currentUser} authLoading={authLoading} />}>
              <Route path="/orders" element={<MyOrdersView />} />
              <Route path="/my-orders" element={<MyOrdersView />} />
              <Route path="/profile" element={<ProfileView />} />
            </Route>
          </Route>

          {/* Mọi URL không khớp (bao gồm /ai-advisor cũ) đều chuyển về trang chủ */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </>
  );
}
