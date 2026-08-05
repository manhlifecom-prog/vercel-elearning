import { NextResponse, type NextRequest } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth";
import { membershipUrl, publicAccountUrl } from "@/lib/app-origin";
import { clearLearningReturnCookie, readLearningReturnIntent } from "@/lib/learning-return-cookie";
import { postLoginUrl } from "@/lib/learning-routing";
import {
  isAcceptablePublicPassword,
  normalizePublicEmail,
  normalizePublicName,
  validatePublicAuthRequest,
} from "@/lib/public-auth";
import { activatePublicLearningSession } from "@/lib/public-auth-server";
import {
  clearSupabaseAuthCookies,
  createServerSupabaseClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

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
  const acceptedTerms = String(formData.get("account_terms") || "") === "accepted";
  if (fullName.length < 2 || !email || !isAcceptablePublicPassword(password) || !acceptedTerms) {
    return redirectPublic("register_unavailable");
  }
  if (!isSupabaseConfigured()) return redirectPublic("session_unavailable");

  await clearSupabaseAuthCookies();
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { name: fullName, account_source: "public_homepage_v1" },
      emailRedirectTo: membershipUrl("/auth/callback"),
    },
  });
  if (error) return redirectPublic("register_unavailable");
  if (!data.session) return redirectPublic("check_email");

  const user = await getAuthenticatedProfile();
  if (!user) {
    await supabase.auth.signOut({ scope: "local" });
    return redirectPublic("not_authorized");
  }
  try {
    await activatePublicLearningSession(user, requestCheck.requestId);
  } catch {
    await supabase.auth.signOut({ scope: "local" });
    return redirectPublic("gift_unavailable");
  }

  const returnTo = await readLearningReturnIntent();
  const response = NextResponse.redirect(postLoginUrl(returnTo), 303);
  clearLearningReturnCookie(response);
  return response;
}
