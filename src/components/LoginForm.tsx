"use client";

import { useActionState } from "react";
import { loginAction, loginWithGoogleAction, type ActionState } from "@/app/actions";
import { SafeBrandImage } from "@/components/BrandedMedia";

const initialState: ActionState = { ok: false };

export function LoginForm({ notice = "", mode = "login" }: { notice?: string; mode?: "login" | "register" }) {
  const [state, formAction, pending] = useActionState(loginAction, initialState);

  return (
    <div className={`tva-login-grid ${mode === "register" ? "register-first" : ""}`}>
      <section className="tva-hero" aria-labelledby="tva-hero-title">
        <div className="tva-hero-portrait">
          <SafeBrandImage alt="Thầy Vinh" />
        </div>
        <div className="tva-hero-copy">
          <span className="tva-eyebrow">Trợ giảng Toán 6–9</span>
          <h1 id="tva-hero-title">Thầy Vinh <em>AI</em></h1>
          <p className="tva-lede">Hỏi bài bất cứ lúc nào. Thầy gợi ý từng bước để con tự hiểu, không chỉ đưa đáp số.</p>
          <ul className="tva-points">
            <li><span>01</span>Gợi mở theo cách thầy Vinh giảng trên lớp</li>
            <li><span>02</span>Luyện tập đúng khối lớp con đang học</li>
            <li><span>03</span>Lịch sử trò chuyện lưu trên tài khoản của con</li>
          </ul>
        </div>
      </section>

      <section className="tva-card" aria-labelledby="existing-login-title">
        <h2 id="existing-login-title">{mode === "register" ? "Bắt đầu với Thầy Vinh AI" : "Đăng nhập"}</h2>
        <p className="tva-card-sub">Dùng email và mật khẩu đã được cấp, hoặc tài khoản Google đã đăng ký.</p>
        {notice ? <div className="message error">{notice}</div> : null}
        <form action={formAction}>
          <label className="field">
            <span>Email</span>
            <input name="email" type="email" autoComplete="email" required placeholder="Email phụ huynh hoặc học sinh" />
          </label>
          <label className="field">
            <span>Mật khẩu</span>
            <input name="password" type="password" autoComplete="current-password" required placeholder="Nhập mật khẩu" />
          </label>
          {state.message ? <div className="message error">{state.message}</div> : null}
          <button className="btn login-submit" disabled={pending} type="submit">
            {pending ? "Đang đăng nhập..." : "Vào trò chuyện"}
          </button>
        </form>
        <div className="login-divider"><span>hoặc</span></div>
        <GoogleAuthButton label={mode === "register" ? "Tiếp tục bằng Google" : "Đăng nhập bằng Google"} />
        <p className="tva-card-foot">Chưa có tài khoản? Chọn “{mode === "register" ? "Tiếp tục bằng Google" : "Đăng nhập bằng Google"}” để tạo tài khoản miễn phí.</p>
      </section>
    </div>
  );
}

function GoogleAuthButton({ label }: { label: string }) {
  return (
    <form action={loginWithGoogleAction}>
      <button className="google-login-btn" type="submit">
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.4-.18-2.06H12v3.9h5.38a4.6 4.6 0 0 1-2 3.02v2.53h3.24c1.9-1.75 2.98-4.33 2.98-7.39Z" />
          <path fill="#34A853" d="M12 22c2.7 0 4.97-.9 6.62-2.38l-3.24-2.53c-.9.6-2.05.96-3.38.96-2.61 0-4.82-1.76-5.61-4.13H3.04v2.61A10 10 0 0 0 12 22Z" />
          <path fill="#FBBC05" d="M6.39 13.92A6 6 0 0 1 6.08 12c0-.67.12-1.32.31-1.92V7.47H3.04A10 10 0 0 0 2 12c0 1.61.39 3.14 1.04 4.53l3.35-2.61Z" />
          <path fill="#EA4335" d="M12 5.95c1.47 0 2.79.5 3.83 1.5l2.87-2.87A9.62 9.62 0 0 0 12 2a10 10 0 0 0-8.96 5.47l3.35 2.61C7.18 7.71 9.39 5.95 12 5.95Z" />
        </svg>
        {label}
      </button>
    </form>
  );
}
