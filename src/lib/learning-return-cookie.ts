import "server-only";

import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { TVT_MEMBERSHIP_BASE_PATH } from "./app-origin";
import { normalizeLearningReturnPath } from "./learning-routing";

export const TVT_LEARNING_RETURN_COOKIE = "tvt-learning-return-v1";

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: TVT_MEMBERSHIP_BASE_PATH,
  priority: "high" as const,
};

export function setLearningReturnCookie(response: NextResponse, value: unknown) {
  const safePath = normalizeLearningReturnPath(value);
  if (!safePath) return;
  response.cookies.set(TVT_LEARNING_RETURN_COOKIE, safePath, {
    ...cookieOptions,
    maxAge: 10 * 60,
  });
}

export function clearLearningReturnCookie(response: NextResponse) {
  response.cookies.set(TVT_LEARNING_RETURN_COOKIE, "", {
    ...cookieOptions,
    expires: new Date(0),
    maxAge: 0,
  });
}

export async function readLearningReturnIntent() {
  const cookieStore = await cookies();
  return normalizeLearningReturnPath(cookieStore.get(TVT_LEARNING_RETURN_COOKIE)?.value || "");
}

export async function consumeLearningReturnIntent() {
  const cookieStore = await cookies();
  const value = normalizeLearningReturnPath(cookieStore.get(TVT_LEARNING_RETURN_COOKIE)?.value || "");
  cookieStore.set(TVT_LEARNING_RETURN_COOKIE, "", {
    ...cookieOptions,
    expires: new Date(0),
    maxAge: 0,
  });
  return value;
}
