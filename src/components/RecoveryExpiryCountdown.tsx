"use client";

import { useEffect, useState } from "react";

export function RecoveryExpiryCountdown({ expiresAt, initialSeconds }: { expiresAt: number; initialSeconds: number }) {
  const [seconds, setSeconds] = useState(initialSeconds);

  useEffect(() => {
    if (seconds <= 0) return;
    const timer = window.setTimeout(
      () => setSeconds(Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000))),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [expiresAt, seconds]);

  const minutes = Math.floor(seconds / 60);
  const remainder = String(seconds % 60).padStart(2, "0");
  return (
    <p className={`recovery-expiry${seconds === 0 ? " is-expired" : ""}`} role="status">
      {seconds > 0 ? `Mã có hiệu lực trong ${minutes}:${remainder}` : "Mã đã hết hạn. Vui lòng nhận mã mới."}
    </p>
  );
}
