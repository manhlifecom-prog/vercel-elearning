export const TVT_MEMBERSHIP_ORIGIN = "https://onthi.thayvinhtoan.vn";
export const TVT_MEMBERSHIP_BASE_PATH = "/hoc";
export const TVT_PUBLIC_ORIGIN = "https://thayvinhtoan.vn";

export function membershipPath(path = "/") {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return normalized === "/" ? TVT_MEMBERSHIP_BASE_PATH : `${TVT_MEMBERSHIP_BASE_PATH}${normalized}`;
}

export function membershipUrl(path = "/") {
  return new URL(membershipPath(path), `${TVT_MEMBERSHIP_ORIGIN}/`).toString();
}

export type PublicAuthMode = "login" | "register";

const PUBLIC_AUTH_REASONS = new Set([
  "auth_required",
  "check_email",
  "concurrent",
  "gift_unavailable",
  "google_error",
  "invalid_credentials",
  "not_authorized",
  "oauth_unavailable",
  "register_unavailable",
  "session_unavailable",
]);

export function publicAccountUrl(options: { reason?: string; mode?: PublicAuthMode } = {}) {
  const url = new URL("/", `${TVT_PUBLIC_ORIGIN}/`);
  if (options.mode) url.searchParams.set("mode", options.mode);
  if (options.reason && PUBLIC_AUTH_REASONS.has(options.reason)) {
    url.searchParams.set("auth", options.reason);
  }
  url.hash = "tai-khoan";
  return url.toString();
}
