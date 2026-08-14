import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const auth = readFileSync(new URL("./auth.ts", import.meta.url), "utf8");
const actions = readFileSync(new URL("../app/actions.ts", import.meta.url), "utf8");
const guard = readFileSync(new URL("../components/SessionGuard.tsx", import.meta.url), "utf8");

test("same-browser login retries reuse a caller generation and explicit user conflict key", () => {
  assert.match(
    auth,
    /registerExclusiveStudentSession\([\s\S]*?user: AppUser,[\s\S]*?requestedSessionId = "",[\s\S]*?cookieWriter\?: SessionCookieWriter/,
  );
  assert.match(auth, /\{ onConflict: "user_id" \}/);
  assert.match(auth, /deriveExclusiveSessionId\(user\.id, requestedSessionId\)/);
});

test("a duplicate OAuth callback resolves the existing profile without overwriting it", () => {
  assert.match(auth, /createError\?\.code === "23505"/);
  assert.match(auth, /concurrentProfile/);
  assert.doesNotMatch(auth, /elearning_profiles"\)\s*\.upsert/);
});

test("stale tab invalidation is generation-safe and cannot erase fresh Supabase auth", () => {
  const clearStart = auth.indexOf("export async function clearDisplacedExclusiveSession");
  const clearEnd = auth.indexOf("\nexport async function removeOwnExclusiveSession", clearStart);
  const clearLease = auth.slice(clearStart, clearEnd);
  assert.ok(clearStart >= 0 && clearEnd > clearStart);
  assert.match(clearLease, /currentFingerprint !== expectedLeaseFingerprint/);
  assert.match(clearLease, /clearMembershipCookie\(cookieStore, EXCLUSIVE_SESSION_COOKIE\)/);
  assert.doesNotMatch(clearLease, /clearSupabaseAuthCookies|auth\.signOut/);
  assert.doesNotMatch(actions, /invalidateDisplacedSessionAction[\s\S]{0,240}clearLocalSession/);
});

test("client redirects only a confirmed displaced lease and keeps transient failures in place", () => {
  assert.match(guard, /result\.status === "displaced"/);
  assert.match(guard, /invalidateDisplacedSessionAction\(result\.leaseFingerprint\)/);
  assert.match(guard, /if \(invalidated\.cleared/);
  assert.match(guard, /router\.refresh\(\)/);
  assert.doesNotMatch(guard, /result\.status === "unavailable"[\s\S]*?location\.replace/);
});
