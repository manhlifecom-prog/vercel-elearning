import { NextResponse, type NextRequest } from "next/server";
import { getAuthenticatedProfileFromClient } from "@/lib/auth";
import { membershipUrl, publicAccountUrl } from "@/lib/app-origin";
import {
  isAcceptablePublicPassword,
  normalizePublicEmail,
  normalizePublicName,
  validatePublicAuthRequest,
} from "@/lib/public-auth";
import { activatePublicLearningSession } from "@/lib/public-auth-server";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { createRouteSupabaseClient } from "@/lib/supabase/route";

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

  const fullName = normalizePublicName(formData.get("full_name"));
  const email = normalizePublicEmail(formData.get("email"));
  const password = String(formData.get("password") || "");
  if (fullName.length < 2 || !email || !isAcceptablePublicPassword(password)) {
    return redirectPublic("register_unavailable");
  }
  if (!isSupabaseConfigured()) return redirectPublic("session_unavailable");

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
  if (error) return routeAuth.apply(redirectPublic("register_unavailable"));
  if (!data.session) return routeAuth.apply(redirectPublic("check_email"));

  const user = await getAuthenticatedProfileFromClient(supabase);
  if (!user) {
    await supabase.auth.signOut({ scope: "local" });
    return routeAuth.apply(redirectPublic("not_authorized"));
  }
  const response = NextResponse.redirect(membershipUrl("/courses"), 303);
  try {
    await activatePublicLearningSession(user, requestCheck.requestId, response.cookies);
  } catch {
    await supabase.auth.signOut({ scope: "local" });
    return routeAuth.apply(redirectPublic("gift_unavailable"));
  }

  return routeAuth.apply(response);
}
