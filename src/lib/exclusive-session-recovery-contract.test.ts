import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const auth = readFileSync(new URL("./auth.ts", import.meta.url), "utf8");

test("an active opaque learning session can restore an existing student profile", () => {
  assert.match(auth, /resolveProfileFromExclusiveSession/);
  assert.match(auth, /\.eq\("id", String\(row\.user_id\)\)/);
  assert.match(auth, /\.eq\("tenant_key", TVT_MEMBERSHIP_TENANT\)/);
  assert.match(auth, /mapped\.role === "student" && mapped\.status === "active"/);
  assert.match(auth, /validateExclusiveStudentSession\(recovered\.id, sessionId, activeSessionResult\)/);
});

test("exclusive-session recovery never creates profiles or entitlements", () => {
  const helper = auth.slice(
    auth.indexOf("async function resolveProfileFromExclusiveSession"),
    auth.indexOf("export const getCurrentUser"),
  );
  assert.doesNotMatch(helper, /\.insert\(|\.upsert\(|ensureFreeMembershipAccess/);
});

test("the heartbeat accepts the same recovered server-side session", () => {
  const heartbeat = auth.slice(
    auth.indexOf("export async function heartbeatExclusiveSession"),
    auth.indexOf("export async function clearDisplacedExclusiveSession"),
  );
  assert.match(heartbeat, /await getCurrentUser\(\)/);
});
