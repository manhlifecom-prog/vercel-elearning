import { NextResponse, type NextRequest } from "next/server";
import { AuthProfileConflictError, getAuthenticatedProfileFromClient } from "@/lib/auth";
import { freeGiftLearningUrl, publicAccountUrl } from "@/lib/app-origin";
import { PUBLIC_AUTH_FLOW_COOKIE } from "@/lib/public-auth";
import { activatePublicLearningSession } from "@/lib/public-auth-server";
import { createRouteSupabaseClient } from "@/lib/supabase/route";
import { createAuthTrace } from "@/lib/auth-observability";

function loginRedirect(reason: string) {
  return NextResponse.redirect(publicAccountUrl({ mode: "login", reason }));
}

export async function GET(request: NextRequest) {
  const requestId = request.cookies.get(PUBLIC_AUTH_FLOW_COOKIE)?.value || crypto.randomUUID();
  const trace = createAuthTrace(requestId);
  if (request.nextUrl.searchParams.get("error")) return trace.apply(loginRedirect("google_error"), "oauth_cancelled");
  const code = request.nextUrl.searchParams.get("code");
  if (!code) return trace.apply(loginRedirect("google_error"), "missing_code");

  const routeAuth = createRouteSupabaseClient(request);
  const supabase = routeAuth.client;
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  trace.mark("auth");
  if (error) return routeAuth.apply(trace.apply(loginRedirect("google_error"), "code_exchange_failed"));

  let user;
  try {
    user = await getAuthenticatedProfileFromClient(supabase);
  } catch (error) {
    if (error instanceof AuthProfileConflictError) {
      await supabase.auth.signOut({ scope: "local" });
      const response = loginRedirect("account_link_conflict");
      return routeAuth.apply(trace.apply(response, "account_link_conflict"));
    }
    throw error;
  }
  trace.mark("profile");
  if (!user) {
    await supabase.auth.signOut({ scope: "local" });
    return routeAuth.apply(trace.apply(loginRedirect("not_authorized"), "not_authorized"));
  }

  const response = NextResponse.redirect(freeGiftLearningUrl());
  if (user.role === "student") {
    try {
      await activatePublicLearningSession(user, requestId, response.cookies);
      trace.mark("session");
      response.cookies.set(PUBLIC_AUTH_FLOW_COOKIE, "", {
        expires: new Date(0),
        httpOnly: true,
        maxAge: 0,
        path: "/hoc",
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
      });
    } catch {
      await supabase.auth.signOut({ scope: "local" });
      return routeAuth.apply(trace.apply(loginRedirect("gift_unavailable"), "session_failed"));
    }
  }

  return routeAuth.apply(trace.apply(response, "success"));
}
