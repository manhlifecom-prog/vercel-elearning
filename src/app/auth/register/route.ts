import { NextResponse, type NextRequest } from "next/server";
import { AuthProfileConflictError, getAuthenticatedProfileFromClient } from "@/lib/auth";
import { freeGiftLearningUrl, membershipUrl, publicAccountUrl } from "@/lib/app-origin";
import {
  isAcceptablePublicPassword,
  normalizePublicEmail,
  normalizePublicName,
  publicAuthErrorReason,
  validatePublicAuthRequest,
} from "@/lib/public-auth";
import { activatePublicLearningSession } from "@/lib/public-auth-server";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { createRouteSupabaseClient } from "@/lib/supabase/route";
import { createAuthTrace } from "@/lib/auth-observability";

function redirectPublic(reason: string) {
  const response = NextResponse.redirect(publicAccountUrl({ mode: "register", reason }), 303);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

function reject(status: number) {
  return new NextResponse("Yêu cầu đăng ký không hợp lệ.", {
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
  const requestCheck = validatePublicAuthRequest(request, formData, "register");
  if (!requestCheck.ok) return reject(requestCheck.status);
  const trace = createAuthTrace(requestCheck.requestId);

  const fullName = normalizePublicName(formData.get("full_name"));
  const email = normalizePublicEmail(formData.get("email"));
  const password = String(formData.get("password") || "");
  if (fullName.length < 2 || !email || !isAcceptablePublicPassword(password)) {
    return trace.apply(redirectPublic("register_unavailable"), "invalid_input");
  }
  if (!isSupabaseConfigured()) return trace.apply(redirectPublic("session_unavailable"), "unconfigured");

  const routeAuth = createRouteSupabaseClient(request);
  routeAuth.clearAuthCookies();
  const supabase = routeAuth.client;
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { name: fullName, account_source: "public_homepage_v1" },
      emailRedirectTo: membershipUrl("/auth/callback"),
    },
  });
  trace.mark("auth");
  if (error) return routeAuth.apply(trace.apply(redirectPublic(publicAuthErrorReason(error, "register_unavailable")), "sign_up_failed"));
  if (!data.session) return routeAuth.apply(trace.apply(redirectPublic("email_not_confirmed"), "confirmation_required"));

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
