import { NextResponse, type NextRequest } from "next/server";
import { getAuthenticatedProfileFromClient } from "@/lib/auth";
import { membershipUrl, publicAccountUrl } from "@/lib/app-origin";
import { PUBLIC_AUTH_FLOW_COOKIE } from "@/lib/public-auth";
import { activatePublicLearningSession } from "@/lib/public-auth-server";
import { createRouteSupabaseClient } from "@/lib/supabase/route";

function loginRedirect(reason: string) {
  return NextResponse.redirect(publicAccountUrl({ mode: "login", reason }));
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (!code) return loginRedirect("google_error");

  const routeAuth = createRouteSupabaseClient(request);
  const supabase = routeAuth.client;
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return routeAuth.apply(loginRedirect("google_error"));

  const user = await getAuthenticatedProfileFromClient(supabase);
  if (!user) {
    await supabase.auth.signOut({ scope: "local" });
    return routeAuth.apply(loginRedirect("not_authorized"));
  }

  const response = NextResponse.redirect(membershipUrl("/courses"));
  if (user.role === "student") {
    try {
      const requestId = request.cookies.get(PUBLIC_AUTH_FLOW_COOKIE)?.value || "";
      await activatePublicLearningSession(user, requestId, response.cookies);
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
      return routeAuth.apply(loginRedirect("gift_unavailable"));
    }
  }

  return routeAuth.apply(response);
}
