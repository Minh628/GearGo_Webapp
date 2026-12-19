import { AppContext, useApp, type AppState } from "./context";
import { useAppProviderValue } from "./hooks/useAppProviderValue";
import { AppRouterView } from "./routes/AppRouterView";
import AppErrorBoundary from "./components/ui/AppErrorBoundary";

// Giữ re-export để tương thích ngược với các import từ ./App
export { AppContext, useApp, type AppState };

/**
 * Root component của ứng dụng GearGo.
 */
export default function App() {
  const { state, currentUser, authLoading, permissionNotice, dismissPermissionNotice } = useAppProviderValue();

  return (
    <AppErrorBoundary>
      <AppContext.Provider value={state}>
        <AppRouterView
          currentUser={currentUser}
          authLoading={authLoading}
          permissionNotice={permissionNotice}
          dismissPermissionNotice={dismissPermissionNotice}
        />
      </AppContext.Provider>
    </AppErrorBoundary>
  );
}
