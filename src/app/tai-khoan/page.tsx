import type { Metadata } from "next";
import Link from "next/link";
import { BookOpenCheck, CheckCircle2, LockKeyhole, MailCheck, ShieldCheck, Users } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { membershipUrl } from "@/lib/app-origin";
import { PUBLIC_AUTH_CONTRACT_VERSION } from "@/lib/public-auth";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Tài khoản học tập | Thầy Vinh Toán",
  description: "Đăng nhập hoặc tạo tài khoản để vào kho học Thầy Vinh Toán.",
  robots: { index: false, follow: false },
};

const notices: Record<string, { title: string; body: string; tone: "success" | "error" | "info" }> = {
  account_link_conflict: {
    title: "Chưa thể nối tài khoản Google",
    body: "Danh tính này đang xung đột với một hồ sơ học tập hiện có. Hệ thống đã dừng an toàn, không thay đổi quyền học. Vui lòng gửi mã yêu cầu bên dưới cho đội hỗ trợ.",
    tone: "error",
  },
  auth_required: { title: "Vui lòng đăng nhập", body: "Đăng nhập để tiếp tục vào kho học và xem đúng các khóa bạn đang có quyền.", tone: "info" },
  check_email: { title: "Kiểm tra hộp thư", body: "Chúng tôi đã gửi liên kết xác minh. Hãy mở email (và cả thư rác) trước khi đăng nhập.", tone: "success" },
  email_not_confirmed: { title: "Email chưa được xác minh", body: "Hãy mở liên kết xác minh trong hộp thư. Bạn chỉ được cấp phiên học sau khi callback hợp lệ.", tone: "info" },
  concurrent: { title: "Phiên học đã thay đổi", body: "Tài khoản vừa được mở trên thiết bị khác. Vui lòng đăng nhập lại để tiếp tục.", tone: "info" },
  google_error: { title: "Google chưa hoàn tất", body: "Bạn có thể thử lại hoặc dùng email và mật khẩu. Không có quyền học nào bị thay đổi.", tone: "error" },
  invalid_credentials: { title: "Thông tin chưa đúng", body: "Kiểm tra lại email và mật khẩu rồi thử lại.", tone: "error" },
  not_authorized: { title: "Tài khoản chưa sẵn sàng", body: "Vui lòng dùng đúng danh tính đã đăng ký hoặc liên hệ đội hỗ trợ.", tone: "error" },
  oauth_unavailable: { title: "Google đang tạm bảo trì", body: "Vui lòng đăng nhập bằng email và mật khẩu trong lúc này.", tone: "error" },
  rate_limited: { title: "Bạn thao tác hơi nhanh", body: "Vui lòng đợi một phút rồi thử lại. Giới hạn này giúp bảo vệ tài khoản của bạn.", tone: "error" },
  register_unavailable: { title: "Chưa thể tạo tài khoản", body: "Kiểm tra lại thông tin hoặc thử đăng nhập nếu email này đã được sử dụng.", tone: "error" },
  recovery_invalid: { title: "Email chưa hợp lệ", body: "Kiểm tra lại địa chỉ email dùng để khôi phục mật khẩu.", tone: "error" },
  session_unavailable: { title: "Hệ thống xác thực đang bận", body: "Vui lòng thử lại sau ít phút.", tone: "error" },
};

function HiddenAuthFields({ intent, requestId }: { intent: string; requestId: string }) {
  return <>
    <input type="hidden" name="auth_contract" value={PUBLIC_AUTH_CONTRACT_VERSION} />
    <input type="hidden" name="intent" value={intent} />
    <input type="hidden" name="auth_request_id" value={requestId} />
    <input className="account-honeypot" type="text" name="company_website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
  </>;
}

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ mode?: string; auth?: string; request_id?: string }> }) {
  const user = await getCurrentUser();
  if (user) redirect(membershipUrl("/courses"));
  const query = await searchParams;
  const mode = query.mode === "register" ? "register" : "login";
  const notice = query.auth ? notices[query.auth] : null;
  const requestId = crypto.randomUUID();
  const supportCode = query.request_id?.slice(0, 36) || requestId;
  const needsEmailConfirmation = query.auth === "check_email" || query.auth === "email_not_confirmed";

  return <main className="account-page">
    <header className="account-header">
      <a className="account-brand" href="https://thayvinhtoan.vn/">
        <span className="account-brand-mark">V</span>
        <span>THẦY VINH TOÁN</span>
      </a>
      <a className="account-home-link" href="https://thayvinhtoan.vn/">← Về trang chủ</a>
    </header>

    <section className="account-shell" aria-labelledby="account-title">
      <aside className="account-intro">
        <div className="account-intro-icon"><BookOpenCheck size={30} /></div>
        <h1 id="account-title">Chào mừng bạn<br />đến lớp học</h1>
        <p>Một tài khoản xuyên suốt để giữ nguyên khóa học, tiến độ và quyền đã được cấp.</p>
        <ul className="account-benefits">
          <li><ShieldCheck /><span><strong>Nội dung đúng quyền</strong><small>Free và trả phí được kiểm tra rõ ràng.</small></span></li>
          <li><Users /><span><strong>Đồng hành cùng bạn</strong><small>Hỗ trợ khi cần, không làm mất dữ liệu cũ.</small></span></li>
          <li><LockKeyhole /><span><strong>An toàn và bảo mật</strong><small>Không ghi email hoặc token vào log vận hành.</small></span></li>
        </ul>
      </aside>

      <div className="account-panel">
        <nav className="account-tabs" aria-label="Chọn chế độ tài khoản">
          <Link className={mode === "login" ? "is-active" : ""} href="/tai-khoan?mode=login">Đăng nhập</Link>
          <Link className={mode === "register" ? "is-active" : ""} href="/tai-khoan?mode=register">Tạo tài khoản</Link>
        </nav>

        {notice && <div className={`account-notice is-${notice.tone}`} role={notice.tone === "error" ? "alert" : "status"}>
          {notice.tone === "success" ? <CheckCircle2 /> : needsEmailConfirmation ? <MailCheck /> : <ShieldCheck />}
          <div><strong>{notice.title}</strong><p>{notice.body}</p></div>
        </div>}

        {needsEmailConfirmation ? <div className="account-confirmation">
          <MailCheck size={54} />
          <h2>Kiểm tra hộp thư</h2>
          <p>Liên kết xác minh chỉ dùng một lần. Sau khi xác minh thành công, bạn sẽ được đưa về đúng kho học.</p>
          <form action="/hoc/auth/register/resend" method="post" className="account-form">
            <HiddenAuthFields intent="registration_resend" requestId={requestId} />
            <label>Email đã đăng ký<input type="email" name="email" required autoComplete="email" placeholder="ban@example.com" /></label>
            <button className="account-button secondary" type="submit">Gửi lại email xác minh</button>
          </form>
          <Link className="account-text-link" href="/tai-khoan?mode=login">Quay lại đăng nhập</Link>
        </div> : <>
          {mode === "login" ? <form action="/hoc/auth/password" method="post" className="account-form">
            <HiddenAuthFields intent="login" requestId={requestId} />
            <label>Email<input type="email" name="email" required autoComplete="email" placeholder="ban@example.com" /></label>
            <label>Mật khẩu<input type="password" name="password" required autoComplete="current-password" placeholder="Nhập mật khẩu" /></label>
            <button className="account-button" type="submit">Đăng nhập</button>
          </form> : <form action="/hoc/auth/register" method="post" className="account-form">
            <HiddenAuthFields intent="register" requestId={requestId} />
            <label>Họ và tên<input type="text" name="full_name" required minLength={2} maxLength={100} autoComplete="name" placeholder="Nguyễn Minh Anh" /></label>
            <label>Email<input type="email" name="email" required autoComplete="email" placeholder="ban@example.com" /></label>
            <label>Mật khẩu<input type="password" name="password" required minLength={8} maxLength={128} autoComplete="new-password" placeholder="Tối thiểu 8 ký tự" /></label>
            <button className="account-button" type="submit">Tạo tài khoản miễn phí</button>
          </form>}

          <div className="account-divider"><span>hoặc</span></div>
          <form action="/hoc/auth/google" method="post" className="account-form account-google-form">
            <HiddenAuthFields intent={mode} requestId={requestId} />
            <button className="account-google" type="submit"><b>G</b> Tiếp tục với Google</button>
          </form>

          {mode === "login" && <details className="account-recovery">
            <summary>Quên mật khẩu?</summary>
            <form action="/hoc/auth/recovery" method="post" className="account-form compact">
              <HiddenAuthFields intent="recovery" requestId={requestId} />
              <label>Email nhận mã<input type="email" name="email" required autoComplete="email" placeholder="ban@example.com" /></label>
              <button className="account-button secondary" type="submit">Gửi mã khôi phục</button>
            </form>
          </details>}
        </>}

        <p className="account-security"><LockKeyhole size={14} /> Phiên học được bảo vệ và chỉ cấp sau khi xác thực hợp lệ.</p>
        {query.auth === "account_link_conflict" && <p className="account-support-code">Mã hỗ trợ: <code>{supportCode}</code></p>}
      </div>
    </section>
  </main>;
}
