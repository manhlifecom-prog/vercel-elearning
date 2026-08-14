"use client";

import { useEffect, useState } from "react";
import { PUBLIC_AUTH_CONTRACT_VERSION } from "@/lib/public-auth";

export function RecoveryResendForm({ startCooldown = false }: { startCooldown?: boolean }) {
  const [seconds, setSeconds] = useState(startCooldown ? 60 : 0);

  useEffect(() => {
    if (seconds <= 0) return;
    const timer = window.setTimeout(() => setSeconds((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [seconds]);

  return (
    <form className="recovery-resend" action="/hoc/auth/recovery" method="post">
      <input type="hidden" name="auth_contract" value={PUBLIC_AUTH_CONTRACT_VERSION} />
      <input type="hidden" name="intent" value="recovery" />
      <input type="hidden" name="auth_request_id" value="" />
      <label className="recovery-honeypot" aria-hidden="true">
        Website công ty
        <input name="company_website" type="text" tabIndex={-1} autoComplete="off" />
      </label>
      <button className="btn secondary recovery-resend-button" type="submit" disabled={seconds > 0}>
        {seconds > 0 ? `Có thể gửi lại sau ${seconds} giây` : "Gửi mã xác nhận"}
      </button>
    </form>
  );
}
