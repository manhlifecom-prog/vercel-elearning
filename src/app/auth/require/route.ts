import { NextResponse, type NextRequest } from "next/server";
import { publicAccountUrl } from "@/lib/app-origin";
import { setLearningReturnCookie } from "@/lib/learning-return-cookie";
import { normalizeLearningReturnPath } from "@/lib/learning-routing";

export async function GET(request: NextRequest) {
  const returnTo = normalizeLearningReturnPath(request.nextUrl.searchParams.get("return_to"));
  const response = NextResponse.redirect(publicAccountUrl({ mode: "login", reason: "auth_required" }), 303);
  response.headers.set("Cache-Control", "no-store");
  if (returnTo) setLearningReturnCookie(response, returnTo);
  return response;
}
