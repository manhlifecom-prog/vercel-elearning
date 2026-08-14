import { NextResponse, type NextRequest } from "next/server";
import { passwordRecoveryUrl, publicAccountUrl } from "@/lib/app-origin";
import { normalizePublicEmail, validatePublicAuthRequest } from "@/lib/public-auth";
import {
  createPasswordRecoveryContext,
  PASSWORD_RECOVERY_COOKIE,
  passwordRecoveryCookieOptions,
  readPasswordRecoveryContext,
} from "@/lib/password-recovery";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { createRouteSupabaseClient } from "@/lib/supabase/route";

function redirectPublic(reason: string) {
  const response = NextResponse.redirect(publicAccountUrl({ mode: "login", reason }), 303);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

function redirectReset(status: string) {
  const response = NextResponse.redirect(passwordRecoveryUrl(status), 303);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

function reject(status: number) {
  return new NextResponse("Yêu cầu khôi phục mật khẩu không hợp lệ.", {
    status,
    headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" },
  });
}

export async function POST(request: NextRequest) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return reject(400);
  }
  const requestCheck = validatePublicAuthRequest(request, formData, "recovery");
  if (!requestCheck.ok) return reject(requestCheck.status);

  const hasSubmittedEmail = formData.has("email");
  const submittedEmail = normalizePublicEmail(formData.get("email"));
  const savedRecovery = readPasswordRecoveryContext(request.cookies.get(PASSWORD_RECOVERY_COOKIE)?.value);
  const email = submittedEmail || savedRecovery?.email || "";
  if (!email) return hasSubmittedEmail ? redirectPublic("recovery_invalid") : redirectReset("expired");
  if (!isSupabaseConfigured()) return redirectReset("session_unavailable");

  const routeAuth = createRouteSupabaseClient(request);
  routeAuth.clearAuthCookies();

  // Deliberately ignore provider errors here. Returning the same response for
  // unknown, rate-limited and existing addresses prevents account discovery.
  await routeAuth.client.auth.resetPasswordForEmail(email);
  // resetPasswordForEmail stages a PKCE verifier even when this OTP-only flow
  // has no redirect link. Remove it before returning the generic response.
  routeAuth.clearAuthCookies();

  const response = redirectReset("sent");
  response.cookies.set(
    PASSWORD_RECOVERY_COOKIE,
    createPasswordRecoveryContext(email),
    passwordRecoveryCookieOptions(),
  );
  return routeAuth.apply(response);
}
