export const TVT_MEMBERSHIP_ORIGIN = (process.env.NEXT_PUBLIC_TVT_MEMBERSHIP_ORIGIN || "https://onthi.thayvinhtoan.vn").replace(/\/+$/, "");
export const TVT_MEMBERSHIP_BASE_PATH = "/hoc";
export const TVT_PUBLIC_ORIGIN = (process.env.NEXT_PUBLIC_TVT_PUBLIC_ORIGIN || "https://thayvinhtoan.vn").replace(/\/+$/, "");
export const TVT_FREE_GIFT_COURSE_ID = "tvt-free-secret-gifts";

export function membershipPath(path = "/") {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return normalized === "/" ? TVT_MEMBERSHIP_BASE_PATH : `${TVT_MEMBERSHIP_BASE_PATH}${normalized}`;
}

export function membershipUrl(path = "/") {
  return new URL(membershipPath(path), `${TVT_MEMBERSHIP_ORIGIN}/`).toString();
}

export function freeGiftLearningUrl() {
  return membershipUrl(`/learn/${TVT_FREE_GIFT_COURSE_ID}`);
}

export type PublicAuthMode = "login" | "register";

const PASSWORD_RECOVERY_STATUSES = new Set([
  "invalid_code",
  "invalid_email",
  "expired",
  "password_mismatch",
  "sent",
  "session_unavailable",
  "update_failed",
]);

const PUBLIC_AUTH_REASONS = new Set([
  "account_link_conflict",
  "auth_required",
  "check_email",
  "concurrent",
  "email_not_confirmed",
  "gift_unavailable",
  "google_error",
  "invalid_credentials",
  "not_authorized",
  "oauth_unavailable",
  "rate_limited",
  "register_unavailable",
  "recovery_invalid",
  "session_unavailable",
]);

export function publicAccountUrl(options: { reason?: string; mode?: PublicAuthMode } = {}) {
  const url = new URL(membershipPath("/login"), `${TVT_MEMBERSHIP_ORIGIN}/`);
  if (options.mode) url.searchParams.set("mode", options.mode);
  if (options.reason && PUBLIC_AUTH_REASONS.has(options.reason)) {
    url.searchParams.set("auth", options.reason);
  }
  return url.toString();
}

export function passwordRecoveryUrl(status?: string) {
  const url = new URL(membershipPath("/reset-password"), `${TVT_MEMBERSHIP_ORIGIN}/`);
  if (status && PASSWORD_RECOVERY_STATUSES.has(status)) url.searchParams.set("status", status);
  return url.toString();
}
