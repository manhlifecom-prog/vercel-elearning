import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { publicAccountUrl } from "@/lib/app-origin";
import { PUBLIC_AUTH_FLOW_COOKIE } from "@/lib/public-auth";
import { activatePublicLearningSession } from "@/lib/public-auth-server";
import { clearLearningReturnCookie, readLearningReturnIntent } from "@/lib/learning-return-cookie";
import { postLoginUrl } from "@/lib/learning-routing";

function loginRedirect(reason: string) {
  return NextResponse.redirect(publicAccountUrl({ mode: "login", reason }));
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (!code) return loginRedirect("google_error");

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return loginRedirect("google_error");

  const user = await getAuthenticatedProfile();
  if (!user) {
    await supabase.auth.signOut({ scope: "local" });
    return loginRedirect("not_authorized");
  }

  if (user.role === "student") {
    try {
      const cookieStore = await cookies();
      const requestId = cookieStore.get(PUBLIC_AUTH_FLOW_COOKIE)?.value || "";
      await activatePublicLearningSession(user, requestId);
      cookieStore.set(PUBLIC_AUTH_FLOW_COOKIE, "", {
        expires: new Date(0),
        httpOnly: true,
        maxAge: 0,
        path: "/hoc",
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
      });
    } catch {
      await supabase.auth.signOut({ scope: "local" });
      return loginRedirect("gift_unavailable");
    }
  }

  const returnTo = await readLearningReturnIntent();
  const response = NextResponse.redirect(postLoginUrl(returnTo), 303);
  clearLearningReturnCookie(response);
  return response;
}
