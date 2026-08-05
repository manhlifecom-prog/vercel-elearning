import { NextResponse, type NextRequest } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth";
import { publicAccountUrl } from "@/lib/app-origin";
import { clearLearningReturnCookie, readLearningReturnIntent } from "@/lib/learning-return-cookie";
import { postLoginUrl } from "@/lib/learning-routing";
import {
  isAcceptableExistingPassword,
  normalizePublicEmail,
  validatePublicAuthRequest,
} from "@/lib/public-auth";
import { activatePublicLearningSession } from "@/lib/public-auth-server";
import {
  clearSupabaseAuthCookies,
  createServerSupabaseClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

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

  const email = normalizePublicEmail(formData.get("email"));
  const password = String(formData.get("password") || "");
  if (!email || !isAcceptableExistingPassword(password)) return redirectPublic("invalid_credentials");
  if (!isSupabaseConfigured()) return redirectPublic("session_unavailable");

  await clearSupabaseAuthCookies();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return redirectPublic("invalid_credentials");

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
