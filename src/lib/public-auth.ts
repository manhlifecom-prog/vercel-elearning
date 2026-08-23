import { TVT_MEMBERSHIP_ORIGIN, TVT_PUBLIC_ORIGIN, type PublicAuthMode } from "./app-origin";

export const PUBLIC_AUTH_CONTRACT_VERSION = "tvt-public-auth-v2";
export const LEGACY_PUBLIC_AUTH_CONTRACT_VERSION = "tvt-public-auth-v1";
export const PUBLIC_AUTH_FLOW_COOKIE = "tvt-public-auth-flow-v1";
export type PublicAuthIntent = PublicAuthMode | "recovery" | "recovery_verify" | "registration_resend";

const PRODUCTION_FORM_ORIGINS = new Set([
  TVT_PUBLIC_ORIGIN,
  "https://thayvinhtoan.vn",
  "https://www.thayvinhtoan.vn",
  TVT_MEMBERSHIP_ORIGIN,
]);

export type PublicAuthRequestCheck =
  | { ok: true; mode: PublicAuthIntent; requestId: string }
  | { ok: false; status: 400 | 403 | 413; reason: string };

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function allowedPublicAuthOrigin(origin: string, production = process.env.NODE_ENV === "production") {
  if (PRODUCTION_FORM_ORIGINS.has(origin)) return true;
  if (/^https:\/\/vercel-elearning-[a-z0-9-]+-manhlifecom-7622s-projects\.vercel\.app$/.test(origin)) return true;
  if (production) return false;
  return /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(origin);
}

export function validatePublicAuthRequest(
  request: Request,
  formData: FormData,
  expectedMode: PublicAuthIntent,
): PublicAuthRequestCheck {
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(contentLength) && contentLength > 16_384) {
    return { ok: false, status: 413, reason: "payload_too_large" };
  }

  const contentType = request.headers.get("content-type") || "";
  if (!contentType.toLowerCase().startsWith("application/x-www-form-urlencoded")) {
    return { ok: false, status: 400, reason: "invalid_content_type" };
  }

  const origin = request.headers.get("origin") || "";
  if (!allowedPublicAuthOrigin(origin)) {
    return { ok: false, status: 403, reason: "invalid_origin" };
  }

  const fetchSite = (request.headers.get("sec-fetch-site") || "").toLowerCase();
  if (fetchSite && fetchSite !== "same-site" && fetchSite !== "same-origin") {
    return { ok: false, status: 403, reason: "invalid_fetch_site" };
  }

  const contract = String(formData.get("auth_contract") || "");
  if (contract !== PUBLIC_AUTH_CONTRACT_VERSION && contract !== LEGACY_PUBLIC_AUTH_CONTRACT_VERSION) {
    return { ok: false, status: 400, reason: "invalid_contract" };
  }
  if (String(formData.get("company_website") || "").trim()) {
    return { ok: false, status: 400, reason: "invalid_form" };
  }

  const mode = String(formData.get("intent") || "");
  if (mode !== expectedMode) {
    return { ok: false, status: 400, reason: "invalid_intent" };
  }

  const submittedRequestId = String(formData.get("auth_request_id") || "").trim();
  return {
    ok: true,
    mode: expectedMode,
    requestId: isUuid(submittedRequestId) ? submittedRequestId : crypto.randomUUID(),
  };
}

export function normalizePublicName(value: FormDataEntryValue | null) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, 100);
}

export function normalizePublicEmail(value: FormDataEntryValue | null) {
  const email = String(value || "").trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254 ? email : "";
}

export function isAcceptablePublicPassword(value: string) {
  return value.length >= 8 && value.length <= 128;
}

export function isAcceptableExistingPassword(value: string) {
  return value.length >= 1 && value.length <= 256;
}

export function normalizeRecoveryOtp(value: FormDataEntryValue | null) {
  const token = String(value || "").replace(/\s+/g, "");
  return /^\d{6}$/.test(token) ? token : "";
}

export function publicAuthErrorReason(
  error: { status?: number; code?: string; message?: string } | null,
  fallback: string,
) {
  if (!error) return fallback;
  const detail = `${error.code || ""} ${error.message || ""}`.toLowerCase();
  if (error.status === 429 || detail.includes("rate") || detail.includes("too many")) return "rate_limited";
  if (detail.includes("email not confirmed") || detail.includes("email_not_confirmed")) return "email_not_confirmed";
  if (detail.includes("identity") && (detail.includes("link") || detail.includes("already"))) return "account_link_conflict";
  return fallback;
}
