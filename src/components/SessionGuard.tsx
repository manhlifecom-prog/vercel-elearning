"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { checkExclusiveSessionAction, invalidateDisplacedSessionAction } from "@/app/actions";

const PUBLIC_ACCOUNT_URL = "https://thayvinhtoan.vn/?mode=login&auth=concurrent#tai-khoan";

export function SessionGuard() {
  const router = useRouter();
  const checkingRef = useRef(false);

  useEffect(() => {
    let stopped = false;

    async function check() {
      if (stopped || checkingRef.current) return;
      checkingRef.current = true;
      try {
        const result = await checkExclusiveSessionAction();
        if (result.status === "displaced" && result.leaseFingerprint && !stopped) {
          const invalidated = await invalidateDisplacedSessionAction(result.leaseFingerprint);
          if (invalidated.cleared && !stopped) {
            window.location.replace(PUBLIC_ACCOUNT_URL);
            return;
          }
          // A different tab finished a newer login after our read. Keep that
          // session and refresh this stale tree instead of signing it out.
          router.refresh();
        }
      } catch {
        // A transient network error must not interrupt an active lesson.
      } finally {
        checkingRef.current = false;
      }
    }

    const timer = window.setInterval(() => void check(), 60_000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") void check();
    };
    const onFocus = () => void check();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onFocus);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocus);
    };
  }, [router]);

  return null;
}
