import { useNavigate } from "react-router";
import Icon from "../../../components/Icon";
import { useLoginView } from "./useLoginView";

export interface LoginViewProps {
  /** Phân tách 2 cổng đăng nhập độc lập: /login (khách hàng) và /staff/login (nhân viên & quản trị) */
  portal?: "customer" | "staff";
}

// ─── Đăng nhập (LoginView - UC1.2, UC1.2.1) ───────────────────────────────────
export function LoginView({ portal = "customer" }: LoginViewProps) {
  const vm = useLoginView(portal);
  const navigate = useNavigate();

  return (
    <div className="auth-page">
      <div className="auth-wrapper">
        <div className="auth-header">
          {vm.isStaffPortal && (
            <span className="auth-portal-tag">Cổng vận hành nội bộ</span>
          )}
          <h1 className="auth-title">
            {vm.isStaffPortal ? "Đăng nhập Nhân viên (Staff)" : "Đăng nhập GearGo"}
          </h1>
          <p className="auth-subtitle">
            {vm.isStaffPortal
              ? "Xác thực tài khoản kho và quản trị để mở bàn làm việc."
              : "Nhập email hoặc số điện thoại để theo dõi lịch thuê và đơn hàng."}
          </p>
        </div>

        <div className="auth-card">
          {vm.lockedAccount && (
            <div className="auth-locked-alert" role="alert">
              <div className="auth-locked-alert-title">
                <Icon name="alert-circle" size={16} />
                <span>Tài khoản hiện đang bị khóa</span>
              </div>
              <p className="auth-locked-alert-reason">
                <strong>Lý do:</strong> {vm.lockedAccount.reason}
              </p>
              <div className="auth-locked-alert-support">
                Liên hệ Hotline <strong>1900 6868</strong> hoặc email <strong>support@geargo.vn</strong> để đối soát và mở khóa.
              </div>
            </div>
          )}

          <form onSubmit={vm.submit} className="auth-form">
            <div className="form-group">
              <label htmlFor="auth-account-input" className="form-label">Email hoặc Số điện thoại *</label>
              <input
                id="auth-account-input"
                name="username"
                type="text"
                autoComplete="username"
                autoFocus
                value={vm.accountInput}
                onChange={(e) => {
                  vm.setAccountInput(e.target.value);
                  vm.resetFeedback();
                }}
                placeholder={vm.isStaffPortal ? "staff@geargo.vn hoặc 0901000002" : "customer@geargo.vn hoặc 0901000003"}
                className={`form-input ${vm.err ? "form-input-error" : ""}`}
              />
            </div>

            <div className="form-group">
              <div className="form-label">
                <label htmlFor="auth-password-input">Mật khẩu *</label>
                <button
                  type="button"
                  onClick={() => navigate("/forgot-password")}
                  className="auth-link text-xs"
                >
                  Quên mật khẩu?
                </button>
              </div>
              <div className="auth-pwd-wrapper">
                <input
                  id="auth-password-input"
                  name="password"
                  type={vm.showPass ? "text" : "password"}
                  autoComplete="current-password"
                  value={vm.pass}
                  onChange={(e) => {
                    vm.setPass(e.target.value);
                    vm.resetFeedback();
                  }}
                  placeholder="Tối thiểu 6 ký tự"
                  className={`form-input ${vm.err ? "form-input-error" : ""}`}
                />
                <button
                  type="button"
                  onClick={() => vm.setShowPass(!vm.showPass)}
                  className="auth-pwd-toggle"
                >
                  {vm.showPass ? "Ẩn" : "Hiện"}
                </button>
              </div>
            </div>

            {vm.err && (
              <div className="form-error-msg" role="alert">
                <div>{vm.err}</div>
                {vm.wrongPortalHint === "staff" && (
                  <button
                    type="button"
                    onClick={() => navigate("/staff/login")}
                    className="auth-link text-xs mt-1.5 inline-block"
                  >
                    Chuyển tới cổng Nhân viên (/staff/login)
                  </button>
                )}
                {vm.wrongPortalHint === "customer" && (
                  <button
                    type="button"
                    onClick={() => navigate("/login")}
                    className="auth-link text-xs mt-1.5 inline-block"
                  >
                    Chuyển tới cổng Khách hàng (/login)
                  </button>
                )}
              </div>
            )}

            <button type="submit" disabled={vm.isSubmitting} className="btn btn-primary btn-lg btn-full mt-2">
              {vm.isSubmitting
                ? "Đang xác thực..."
                : vm.isStaffPortal
                ? "Đăng nhập cổng Staff"
                : "Đăng nhập hệ thống"}
            </button>

            <div className="pt-4 mt-1 border-t border-[var(--line-hair)] text-[13.5px] text-[var(--ink-secondary)]">
              {!vm.isStaffPortal ? (
                <p className="m-0">
                  Chưa có tài khoản?{" "}
                  <button type="button" onClick={() => navigate("/register")} className="auth-link">
                    Đăng ký ngay
                  </button>
                </p>
              ) : (
                <p className="m-0">
                  Bạn là khách thuê đồ?{" "}
                  <button type="button" onClick={() => navigate("/login")} className="auth-link">
                    Về trang đăng nhập khách
                  </button>
                </p>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
