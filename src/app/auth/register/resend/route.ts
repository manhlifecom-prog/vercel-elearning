import { NextResponse, type NextRequest } from "next/server";
import { membershipUrl, publicAccountUrl } from "@/lib/app-origin";
import { normalizePublicEmail, publicAuthErrorReason, validatePublicAuthRequest } from "@/lib/public-auth";
import { createAuthTrace } from "@/lib/auth-observability";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { createRouteSupabaseClient } from "@/lib/supabase/route";

function redirectPublic(reason: string, requestId?: string) {
  const url = new URL(publicAccountUrl({ mode: "register", reason }));
  if (reason === "account_link_conflict" && requestId) url.searchParams.set("request_id", requestId);
  return NextResponse.redirect(url, 303);
}

export async function POST(request: NextRequest) {
  let formData: FormData;
  try { formData = await request.formData(); } catch { return new NextResponse("Yêu cầu không hợp lệ.", { status: 400 }); }
  const check = validatePublicAuthRequest(request, formData, "registration_resend");
  if (!check.ok) return new NextResponse("Yêu cầu không hợp lệ.", { status: check.status });
  const trace = createAuthTrace(check.requestId);
  const email = normalizePublicEmail(formData.get("email"));
  if (!email) return trace.apply(redirectPublic("register_unavailable"), "invalid_email");
  if (!isSupabaseConfigured()) return trace.apply(redirectPublic("session_unavailable"), "unconfigured");

  const routeAuth = createRouteSupabaseClient(request);
  routeAuth.clearAuthCookies();
  const { error } = await routeAuth.client.auth.resend({
    type: "signup",
    email,
    options: { emailRedirectTo: membershipUrl("/auth/callback") },
  });
  trace.mark("auth");
  const reason = publicAuthErrorReason(error, "check_email");
  return routeAuth.apply(trace.apply(redirectPublic(reason, check.requestId), error ? reason : "resend_sent"));
}
