import { createHmac, timingSafeEqual } from "node:crypto";
import { TVT_MEMBERSHIP_BASE_PATH } from "@/lib/app-origin";
import { normalizePublicEmail } from "@/lib/public-auth";

export const PASSWORD_RECOVERY_COOKIE = "tvt-password-recovery-v1";
export const PASSWORD_RECOVERY_TTL_SECONDS = 5 * 60;

type RecoveryContext = {
  email: string;
  expiresAt: number;
};

type RecoveryCookieOptions = {
  expires?: Date;
  httpOnly?: boolean;
  maxAge?: number;
  path?: string;
  priority?: "low" | "medium" | "high";
  sameSite?: boolean | "lax" | "strict" | "none";
  secure?: boolean;
};

function signingSecret() {
  const secret = process.env.PASSWORD_RECOVERY_COOKIE_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("Thiếu khóa ký phiên khôi phục mật khẩu.");
  return secret;
}

function signature(payload: string) {
  return createHmac("sha256", signingSecret()).update(payload).digest("base64url");
}

export function createPasswordRecoveryContext(email: string, now = Date.now()) {
  const normalizedEmail = normalizePublicEmail(email);
  if (!normalizedEmail) throw new Error("Email khôi phục không hợp lệ.");
  const context: RecoveryContext = {
    email: normalizedEmail,
    expiresAt: now + PASSWORD_RECOVERY_TTL_SECONDS * 1000,
  };
  const payload = Buffer.from(JSON.stringify(context)).toString("base64url");
  return `${payload}.${signature(payload)}`;
}

export function readPasswordRecoveryContext(value: string | undefined, now = Date.now()): RecoveryContext | null {
  if (!value) return null;
  const [payload, submittedSignature, ...extra] = value.split(".");
  if (!payload || !submittedSignature || extra.length) return null;
  const expectedSignature = signature(payload);
  const expected = Buffer.from(expectedSignature);
  const submitted = Buffer.from(submittedSignature);
  if (expected.length !== submitted.length || !timingSafeEqual(expected, submitted)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Partial<RecoveryContext>;
    const email = normalizePublicEmail(parsed.email || "");
    const expiresAt = Number(parsed.expiresAt);
    if (!email || !Number.isFinite(expiresAt) || expiresAt <= now) return null;
    return { email, expiresAt };
  } catch {
    return null;
  }
}

export function passwordRecoveryCookieOptions(): RecoveryCookieOptions {
  return {
    httpOnly: true,
    maxAge: PASSWORD_RECOVERY_TTL_SECONDS,
    path: TVT_MEMBERSHIP_BASE_PATH,
    priority: "high",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  };
}

export function recoveryRemainingSeconds(expiresAt: number, now = Date.now()) {
  return Math.max(0, Math.ceil((expiresAt - now) / 1000));
}

export function clearPasswordRecoveryCookie(response: { cookies: { set: (name: string, value: string, options: RecoveryCookieOptions) => unknown } }) {
  response.cookies.set(PASSWORD_RECOVERY_COOKIE, "", {
    ...passwordRecoveryCookieOptions(),
    expires: new Date(0),
    maxAge: 0,
  });
}
