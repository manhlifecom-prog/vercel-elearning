import { NextResponse, type NextRequest } from "next/server";
import { AuthProfileConflictError, getAuthenticatedProfileFromClient } from "@/lib/auth";
import { freeGiftLearningUrl, publicAccountUrl } from "@/lib/app-origin";
import {
  isAcceptableExistingPassword,
  normalizePublicEmail,
  publicAuthErrorReason,
  validatePublicAuthRequest,
} from "@/lib/public-auth";
import { activatePublicLearningSession } from "@/lib/public-auth-server";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { createRouteSupabaseClient } from "@/lib/supabase/route";
import { createAuthTrace } from "@/lib/auth-observability";

function redirectPublic(reason: string) {
  const response = NextResponse.redirect(publicAccountUrl({ mode: "login", reason }), 303);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

function reject(status: number) {
  return new NextResponse("Yêu cầu đăng nhập không hợp lệ.", {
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
  const requestCheck = validatePublicAuthRequest(request, formData, "login");
  if (!requestCheck.ok) return reject(requestCheck.status);
  const trace = createAuthTrace(requestCheck.requestId);

  const email = normalizePublicEmail(formData.get("email"));
  const password = String(formData.get("password") || "");
  if (!email || !isAcceptableExistingPassword(password)) return trace.apply(redirectPublic("invalid_credentials"), "invalid_input");
  if (!isSupabaseConfigured()) return trace.apply(redirectPublic("session_unavailable"), "unconfigured");

  const routeAuth = createRouteSupabaseClient(request);
  routeAuth.clearAuthCookies();
  const supabase = routeAuth.client;
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  trace.mark("auth");
  if (error) return routeAuth.apply(trace.apply(redirectPublic(publicAuthErrorReason(error, "invalid_credentials")), "sign_in_failed"));

  let user;
  try {
    user = await getAuthenticatedProfileFromClient(supabase);
  } catch (error) {
    if (error instanceof AuthProfileConflictError) {
      await supabase.auth.signOut({ scope: "local" });
      return routeAuth.apply(trace.apply(redirectPublic("account_link_conflict"), "account_link_conflict"));
    }
    throw error;
  }
  trace.mark("profile");
  if (!user) {
    await supabase.auth.signOut({ scope: "local" });
    return routeAuth.apply(trace.apply(redirectPublic("not_authorized"), "not_authorized"));
  }

  const response = NextResponse.redirect(freeGiftLearningUrl(), 303);
  try {
    await activatePublicLearningSession(user, requestCheck.requestId, response.cookies);
    trace.mark("session");
  } catch {
    await supabase.auth.signOut({ scope: "local" });
    return routeAuth.apply(trace.apply(redirectPublic("gift_unavailable"), "session_failed"));
  }

  return routeAuth.apply(trace.apply(response, "success"));
}
