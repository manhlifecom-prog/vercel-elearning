import Link from "next/link";
import { cookies } from "next/headers";
import { passwordRecoveryUrl, publicAccountUrl } from "@/lib/app-origin";
import { PUBLIC_AUTH_CONTRACT_VERSION } from "@/lib/public-auth";
import { RecoveryResendForm } from "@/components/RecoveryResendForm";
import { RecoveryExpiryCountdown } from "@/components/RecoveryExpiryCountdown";
import { PASSWORD_RECOVERY_COOKIE, readPasswordRecoveryContext, recoveryRemainingSeconds } from "@/lib/password-recovery";

const STATUS_MESSAGES: Record<string, { text: string; error: boolean }> = {
  invalid_code: { text: "Mã xác nhận không đúng hoặc đã hết hạn. Vui lòng kiểm tra lại hoặc gửi mã mới.", error: true },
  expired: { text: "Mã hoặc phiên khôi phục đã hết 5 phút. Vui lòng quay lại đăng nhập và chọn Quên mật khẩu để nhận mã mới.", error: true },
  password_mismatch: { text: "Hai mật khẩu phải giống nhau và có từ 8 đến 128 ký tự.", error: true },
  sent: { text: "Nếu email tồn tại trong hệ thống, mã xác nhận 6 số đã được gửi. Vui lòng kiểm tra cả thư rác.", error: false },
  session_unavailable: { text: "Hệ thống gửi mã đang tạm bảo trì. Vui lòng thử lại sau.", error: true },
  update_failed: { text: "Chưa thể đổi mật khẩu hoặc kích hoạt phiên học. Vui lòng thử lại bằng mã mới.", error: true },
};

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status = "" } = await searchParams;
  const notice = STATUS_MESSAGES[status];
  const recovery = readPasswordRecoveryContext((await cookies()).get(PASSWORD_RECOVERY_COOKIE)?.value);
  const recoverySeconds = recovery ? recoveryRemainingSeconds(recovery.expiresAt) : 0;

  return (
    <main className="login-wrap recovery-page">
      <section className="login-card recovery-card" aria-labelledby="recovery-title">
        <span className="login-eyebrow">Khôi phục tài khoản học</span>
        <h1 id="recovery-title">Đặt lại mật khẩu</h1>
        <p>Nhập mã xác nhận 6 số trong email, mật khẩu mới và xác nhận lại mật khẩu.</p>
        {notice ? <div className={`message${notice.error ? " error" : ""}`} role="status">{notice.text}</div> : null}
        {recovery ? <RecoveryExpiryCountdown expiresAt={recovery.expiresAt} initialSeconds={recoverySeconds} /> : null}

        {recovery ? <form action="/hoc/auth/recovery/verify" method="post">
          <input type="hidden" name="auth_contract" value={PUBLIC_AUTH_CONTRACT_VERSION} />
          <input type="hidden" name="intent" value="recovery_verify" />
          <input type="hidden" name="auth_request_id" value={crypto.randomUUID()} />
          <label className="recovery-honeypot" aria-hidden="true">
            Website công ty
            <input name="company_website" type="text" tabIndex={-1} autoComplete="off" />
          </label>
          <label className="field">
            <span>Mã xác nhận 6 số</span>
            <input name="token" type="text" inputMode="numeric" pattern="[0-9]{6}" minLength={6} maxLength={6} autoComplete="one-time-code" required placeholder="000000" />
          </label>
          <div className="recovery-password-grid">
            <label className="field">
              <span>Mật khẩu mới</span>
              <input name="password" type="password" minLength={8} maxLength={128} autoComplete="new-password" required placeholder="Tối thiểu 8 ký tự" />
            </label>
            <label className="field">
              <span>Nhập lại mật khẩu mới</span>
              <input name="password_confirmation" type="password" minLength={8} maxLength={128} autoComplete="new-password" required placeholder="Nhập lại mật khẩu" />
            </label>
          </div>
          <button className="btn login-submit" type="submit">Đổi mật khẩu &amp; vào học</button>
        </form> : (
          <div className="recovery-expired-action">
            <Link className="btn login-submit" href={publicAccountUrl({ mode: "login" })}>Nhận mã mới</Link>
          </div>
        )}

        {recovery ? <>
          <div className="recovery-separator"><span>Chưa nhận được mã?</span></div>
          <RecoveryResendForm startCooldown={status === "sent"} />
        </> : null}
        <p className="recovery-help">Nếu tài khoản trước đây đăng nhập bằng Google, học viên vẫn có thể tiếp tục bằng đúng tài khoản Google đó.</p>
        <div className="recovery-links">
          <Link href={publicAccountUrl({ mode: "login" })}>Quay lại đăng nhập</Link>
          {recovery ? <Link href={passwordRecoveryUrl()}>Nhập lại mã</Link> : null}
        </div>
      </section>
    </main>
  );
}
