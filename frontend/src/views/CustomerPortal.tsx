import { useEffect } from "react";
import { useApp } from "../App";
import { CartView } from "../modules/orders/CartView";
import { CheckoutView } from "../modules/orders/CheckoutView";
import { OrderConfirmedView } from "../modules/orders/OrderConfirmedView";
import { MyOrdersView } from "../modules/orders/MyOrdersView";
import { ProfileView } from "../modules/auth/ProfileView";

export default function CustomerPortal() {
  const app = useApp();
  const needsLogin = (app.page === "my-orders" || app.page === "profile") && !app.currentUser;
  const legacyAiPage = app.page === "ai-advisor";

  useEffect(() => {
    if (needsLogin) {
      app.setPage("login");
    } else if (legacyAiPage) {
      // Màn Tư vấn AI cũ đã gỡ ở TASK-02; điều hướng tạm về trang chủ trước khi TASK-03 chuyển sang react-router v7
      app.setPage("home");
    }
  }, [needsLogin, legacyAiPage, app]);

  if (needsLogin || legacyAiPage) return null;
  if (app.page === "cart") return <CartView />;
  if (app.page === "checkout") return <CheckoutView />;
  if (app.page === "order-confirmed") return <OrderConfirmedView />;
  if (app.page === "my-orders") return <MyOrdersView />;
  if (app.page === "profile") return <ProfileView />;
  return null;
}
