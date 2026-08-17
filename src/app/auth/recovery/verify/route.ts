import { NextResponse, type NextRequest } from "next/server";
import { getAuthenticatedProfileFromClient } from "@/lib/auth";
import { freeGiftLearningUrl, passwordRecoveryUrl } from "@/lib/app-origin";
import {
  isAcceptablePublicPassword,
  normalizeRecoveryOtp,
  validatePublicAuthRequest,
} from "@/lib/public-auth";
import {
  clearPasswordRecoveryCookie,
  PASSWORD_RECOVERY_COOKIE,
  readPasswordRecoveryContext,
} from "@/lib/password-recovery";
import { activatePublicLearningSession } from "@/lib/public-auth-server";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { createRouteSupabaseClient } from "@/lib/supabase/route";

function redirectReset(status: string) {
  const response = NextResponse.redirect(passwordRecoveryUrl(status), 303);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

function reject(status: number) {
  return new NextResponse("Yêu cầu đổi mật khẩu không hợp lệ.", {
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
  const requestCheck = validatePublicAuthRequest(request, formData, "recovery_verify");
  if (!requestCheck.ok) return reject(requestCheck.status);

  const recovery = readPasswordRecoveryContext(request.cookies.get(PASSWORD_RECOVERY_COOKIE)?.value);
  const token = normalizeRecoveryOtp(formData.get("token"));
  const password = String(formData.get("password") || "");
  const passwordConfirmation = String(formData.get("password_confirmation") || "");
  if (!recovery) return redirectReset("expired");
  if (!token) return redirectReset("invalid_code");
  if (!isAcceptablePublicPassword(password) || password !== passwordConfirmation) {
    return redirectReset("password_mismatch");
  }
  if (!isSupabaseConfigured()) return redirectReset("session_unavailable");

  const routeAuth = createRouteSupabaseClient(request);
  routeAuth.clearAuthCookies();
  const supabase = routeAuth.client;
  const { error: verifyError } = await supabase.auth.verifyOtp({ email: recovery.email, token, type: "recovery" });
  if (verifyError) return routeAuth.apply(redirectReset("invalid_code"));

  const { error: updateError } = await supabase.auth.updateUser({ password });
  if (updateError) {
    await supabase.auth.signOut({ scope: "local" });
    return routeAuth.apply(redirectReset("update_failed"));
  }

  const user = await getAuthenticatedProfileFromClient(supabase);
  if (!user) {
    await supabase.auth.signOut({ scope: "local" });
    return routeAuth.apply(redirectReset("update_failed"));
  }

  await supabase.auth.signOut({ scope: "others" });
  const response = NextResponse.redirect(`${freeGiftLearningUrl()}?password=updated`, 303);
  clearPasswordRecoveryCookie(response);
  try {
    await activatePublicLearningSession(user, requestCheck.requestId, response.cookies);
  } catch {
    await supabase.auth.signOut({ scope: "local" });
    return routeAuth.apply(redirectReset("update_failed"));
  }

  return routeAuth.apply(response);
}
