import { NextResponse, type NextRequest } from "next/server";
import { membershipUrl, publicAccountUrl, type PublicAuthMode } from "@/lib/app-origin";
import {
  PUBLIC_AUTH_FLOW_COOKIE,
  validatePublicAuthRequest,
} from "@/lib/public-auth";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { createRouteSupabaseClient } from "@/lib/supabase/route";

function redirectPublic(mode: PublicAuthMode, reason: string) {
  const response = NextResponse.redirect(publicAccountUrl({ mode, reason }), 303);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

function reject(status: number) {
  return new NextResponse("Yêu cầu Google không hợp lệ.", {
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
  const intent = String(formData.get("intent") || "") === "register" ? "register" : "login";
  const requestCheck = validatePublicAuthRequest(request, formData, intent);
  if (!requestCheck.ok) return reject(requestCheck.status);
  if (!isSupabaseConfigured()) return redirectPublic(intent, "oauth_unavailable");

  const routeAuth = createRouteSupabaseClient(request);
  routeAuth.clearAuthCookies();
  const supabase = routeAuth.client;
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: membershipUrl("/auth/callback"),
      queryParams: { prompt: "select_account" },
    },
  });
  if (error || !data.url) return routeAuth.apply(redirectPublic(intent, "google_error"));
  const response = NextResponse.redirect(data.url, 303);
  response.cookies.set(PUBLIC_AUTH_FLOW_COOKIE, requestCheck.requestId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/hoc",
    maxAge: 10 * 60,
    priority: "high",
  });
  return routeAuth.apply(response);
}
