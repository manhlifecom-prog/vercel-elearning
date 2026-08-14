import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const requestRoute = readFileSync(new URL("../app/auth/recovery/route.ts", import.meta.url), "utf8");
const verifyRoute = readFileSync(new URL("../app/auth/recovery/verify/route.ts", import.meta.url), "utf8");
const resetPage = readFileSync(new URL("../app/reset-password/page.tsx", import.meta.url), "utf8");

test("password recovery request is non-enumerating and delegates OTP delivery to Supabase", () => {
  assert.match(requestRoute, /resetPasswordForEmail/);
  assert.match(requestRoute, /validatePublicAuthRequest\(request, formData, "recovery"\)/);
  assert.match(requestRoute, /ignore provider errors/);
  assert.doesNotMatch(requestRoute, /admin\.generateLink|createUser/);
  assert.match(requestRoute, /redirectReset\("sent"\)/);
});

test("OTP verification changes only the password and restores the existing learning session", () => {
  assert.match(verifyRoute, /verifyOtp\(\{ email: recovery\.email, token, type: "recovery" \}\)/);
  assert.match(verifyRoute, /updateUser\(\{ password \}\)/);
  assert.match(verifyRoute, /signOut\(\{ scope: "others" \}\)/);
  assert.match(verifyRoute, /getAuthenticatedProfileFromClient\(supabase\)/);
  assert.match(verifyRoute, /activatePublicLearningSession\(user, requestCheck\.requestId, response\.cookies\)/);
  assert.doesNotMatch(verifyRoute, /signUp|createUser|ensureProfile/);
});

test("reset page keeps email server-side and only collects OTP plus confirmed password", () => {
  assert.doesNotMatch(resetPage, /name="email"/);
  assert.match(resetPage, /name="token"/);
  assert.match(resetPage, /pattern="\[0-9\]\{6\}"/);
  assert.match(resetPage, /name="password_confirmation"/);
  assert.doesNotMatch(resetPage, /searchParams.*email/);
  assert.match(resetPage, /PASSWORD_RECOVERY_COOKIE/);
});
