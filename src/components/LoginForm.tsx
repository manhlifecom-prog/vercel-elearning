"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { loginAction, loginWithGoogleAction, type ActionState } from "@/app/actions";
import { SafeBrandImage } from "@/components/BrandedMedia";
import { BrandMark } from "@/components/BrandMark";

const initialState: ActionState = { ok: false };

export function LoginForm({ notice = "", mode = "login" }: { notice?: string; mode?: "login" | "register" }) {
  const [state, formAction, pending] = useActionState(loginAction, initialState);

  return (
    <div className={`tv-login login-choice-grid ${mode === "register" ? "register-first" : ""}`}>
      <aside className="tv-login-brand" aria-label="Thầy Vinh Toán">
        <BrandMark tone="paper" sub="Khu học trực tuyến" />
        <div className="tv-login-brand-copy">
          <p className="tv-login-statement">Mỗi ngày hiểu thêm một bước Toán.</p>
          <p className="tv-login-lede">Video bài giảng, tài liệu và Thầy Vinh AI hỏi bài, chung một tài khoản.</p>
        </div>
        <p className="tv-login-formula" aria-hidden="true">x = <span className="tv-frac"><span>−b ± √Δ</span><span>2a</span></span></p>
        <SafeBrandImage className="tv-login-portrait" alt="Thầy Vinh" />
      </aside>
      <div className="tv-login-forms">
      <section className="login-card existing-login-card" aria-labelledby="existing-login-title">
        <span className="login-eyebrow">Đã có tài khoản</span>
        <h1 id="existing-login-title">Đăng nhập</h1>
        <p>Dùng email và mật khẩu đã được cấp, hoặc tiếp tục bằng đúng tài khoản Google đã đăng ký trước đây.</p>
        {notice ? <div className="message error" role="alert">{notice}</div> : null}
        <form action={formAction} aria-busy={pending}>
          <label className="field">
            <span>Email</span>
            <input name="email" type="email" autoComplete="email" required placeholder="Email phụ huynh hoặc học sinh" />
          </label>
          <label className="field">
            <span>Mật khẩu</span>
            <input name="password" type="password" autoComplete="current-password" required placeholder="Nhập mật khẩu" />
          </label>
          {state.message ? <div className="message error" role="alert" aria-live="assertive">{state.message}</div> : null}
          <button className="btn login-submit" disabled={pending} type="submit">
            {pending ? <><span className="login-spinner" aria-hidden="true" /> Đang đăng nhập…</> : "Đăng nhập"}
          </button>
        </form>
        <div className="login-divider"><span>hoặc</span></div>
        <GoogleAuthButton label="Đăng nhập bằng Google" />
      </section>

      <section className="login-card register-card" aria-labelledby="register-title">
        <span className="login-eyebrow">Người học mới</span>
        <h2 id="register-title">Đăng ký miễn phí</h2>
        <p>Tạo tài khoản để mở kho video và tài liệu Bí mật. Việc đăng ký không tự mua Math Coaching và không tự mở khóa trả phí.</p>
        <ul className="register-benefits">
          <li>Mở nội dung Free đã được duyệt</li>
          <li>Lưu tiến độ trên cùng một tài khoản</li>
          <li>Quyền trả phí chỉ cấp sau xác minh riêng</li>
        </ul>
        <GoogleAuthButton label="Đăng ký bằng Google" />
        <a className="back-to-bimat" href="https://bimat.thayvinhtoan.vn/">Về trang Bí Mật</a>
      </section>
      </div>
    </div>
  );
}

function GoogleAuthButton({ label }: { label: string }) {
  return (
    <form action={loginWithGoogleAction}>
      <GoogleSubmit label={label} />
    </form>
  );
}

function GoogleSubmit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
      <button className="google-login-btn" type="submit" disabled={pending} aria-busy={pending}>
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.4-.18-2.06H12v3.9h5.38a4.6 4.6 0 0 1-2 3.02v2.53h3.24c1.9-1.75 2.98-4.33 2.98-7.39Z" />
          <path fill="#34A853" d="M12 22c2.7 0 4.97-.9 6.62-2.38l-3.24-2.53c-.9.6-2.05.96-3.38.96-2.61 0-4.82-1.76-5.61-4.13H3.04v2.61A10 10 0 0 0 12 22Z" />
          <path fill="#FBBC05" d="M6.39 13.92A6 6 0 0 1 6.08 12c0-.67.12-1.32.31-1.92V7.47H3.04A10 10 0 0 0 2 12c0 1.61.39 3.14 1.04 4.53l3.35-2.61Z" />
          <path fill="#EA4335" d="M12 5.95c1.47 0 2.79.5 3.83 1.5l2.87-2.87A9.62 9.62 0 0 0 12 2a10 10 0 0 0-8.96 5.47l3.35 2.61C7.18 7.71 9.39 5.95 12 5.95Z" />
        </svg>
        {pending ? "Đang chuyển tới Google…" : label}
      </button>
  );
}
