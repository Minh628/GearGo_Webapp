import type { FormEvent } from "react";

interface ForgotStepOtpProps {
  contact: string;
  otp: string;
  setOtp: (v: string) => void;
  err: string;
  notice?: string;
  clearErr: () => void;
  loading: boolean;
  onSubmit: (e: FormEvent) => Promise<void>;
  onResendOtp: () => Promise<void>;
  onChangeContact: () => void;
}

/**
 * Bước 2 khôi phục mật khẩu: nhập và xác minh mã OTP 6 chữ số (UC1.4 / UC15).
 */
export function ForgotStepOtp({
  contact,
  otp,
  setOtp,
  err,
  notice,
  clearErr,
  loading,
  onSubmit,
  onResendOtp,
  onChangeContact,
}: ForgotStepOtpProps) {
  return (
    <div className="auth-page">
      <div className="auth-wrapper">
        <div className="auth-header">
          <h2 className="auth-title">Nhập mã xác minh OTP</h2>
          <p className="auth-subtitle">
            Mã OTP gồm 6 chữ số đã được gửi đến <strong>{contact}</strong>.
          </p>
        </div>

        <div className="auth-card">
          <div className="policy-banner mb-5">
            Mã thử nghiệm demo: <strong className="font-mono-num">123456</strong> (hoặc nhập mã 6 số trong email vừa nhận).
          </div>

          <form onSubmit={(e) => void onSubmit(e)} className="auth-form">
            <div className="form-group">
              <label className="form-label">Mã OTP (6 số)</label>
              <input
                autoFocus
                type="text"
                maxLength={6}
                value={otp}
                onChange={(e) => {
                  setOtp(e.target.value.replace(/\D/g, ""));
                  clearErr();
                }}
                placeholder="123456"
                className={`form-input auth-otp-input ${err ? "form-input-error" : ""}`}
              />
              {err && <div className="form-error-msg">{err}</div>}
              {notice && (
                <div role="status" className="mt-2 text-xs text-[var(--status-ok)] bg-[var(--status-ok-bg)] border border-[#CEE3D7] rounded-[var(--radius-control)] px-3 py-2">
                  {notice}
                </div>
              )}
            </div>

            <button type="submit" disabled={loading} className="btn btn-primary btn-lg btn-full mt-1">
              {loading ? "Đang xác minh..." : "Xác minh mã OTP"}
            </button>

            <div className="flex justify-between items-center pt-4 mt-1 border-t border-[var(--line-hair)] text-xs">
              <button
                type="button"
                onClick={() => void onResendOtp()}
                className="auth-link"
              >
                Gửi lại mã OTP
              </button>
              <button
                type="button"
                onClick={onChangeContact}
                className="auth-link"
              >
                Đổi email / SĐT
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
