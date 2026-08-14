import "server-only";

import type { AppUser } from "./types";
import { registerExclusiveStudentSession } from "./auth";
import { ensureFreeMembershipAccess } from "./membership";

type SessionCookieWriter = Parameters<typeof registerExclusiveStudentSession>[2];

export async function activatePublicLearningSession(
  user: AppUser,
  requestId = "",
  cookieWriter?: SessionCookieWriter,
) {
  if (user.role !== "student") return;
  const access = await ensureFreeMembershipAccess(user);
  if (!access.schemaReady || access.granted < 1) {
    throw new Error("FREE_GIFT_UNAVAILABLE");
  }
  await registerExclusiveStudentSession(user, requestId, cookieWriter);
}
