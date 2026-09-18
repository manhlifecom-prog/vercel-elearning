import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const portalRoot = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
const loginCompatibility = readFileSync(new URL("../app/login/page.tsx", import.meta.url), "utf8");
const courses = readFileSync(new URL("../app/courses/page.tsx", import.meta.url), "utf8");
const learn = readFileSync(new URL("../app/learn/[courseId]/page.tsx", import.meta.url), "utf8");
const passwordRoute = readFileSync(new URL("../app/auth/password/route.ts", import.meta.url), "utf8");
const registerRoute = readFileSync(new URL("../app/auth/register/route.ts", import.meta.url), "utf8");
const googleRoute = readFileSync(new URL("../app/auth/google/route.ts", import.meta.url), "utf8");
const appOrigin = readFileSync(new URL("app-origin.ts", import.meta.url), "utf8");

test("onthi keeps anonymous login and learning routes on its own host", () => {
  assert.match(portalRoot, /<LoginForm/);
  assert.match(portalRoot, /className="login-wrap"/);
  assert.match(loginCompatibility, /<LoginForm/);
  assert.match(appOrigin, /TVT_MEMBERSHIP_ORIGIN = "https:\/\/onthi\.thayvinhtoan\.vn"/);
  assert.match(appOrigin, /TVT_PUBLIC_ORIGIN = "https:\/\/onthi\.thayvinhtoan\.vn"/);
  assert.doesNotMatch(appOrigin, /= "https:\/\/thayvinhtoan\.vn"/);
});

test("anonymous course and lesson requests return to the embedded root account section", () => {
  assert.match(courses, /getMembershipAccess\(\)/);
  assert.match(courses, /reason: access\.denialReason/);
  assert.match(learn, /getMembershipAccess\(\)/);
  assert.match(learn, /reason: access\.denialReason/);
  assert.match(learn, /LearningPlayer/);
});

test("public credential mutations are explicit POST handlers with the shared request contract", () => {
  for (const route of [passwordRoute, registerRoute, googleRoute]) {
    assert.match(route, /export async function POST/);
    assert.match(route, /validatePublicAuthRequest/);
    assert.doesNotMatch(route, /export async function GET/);
  }
  assert.match(passwordRoute, /signInWithPassword/);
  assert.match(registerRoute, /auth\.signUp/);
  assert.doesNotMatch(registerRoute, /account_terms|acceptedTerms/);
  assert.match(googleRoute, /signInWithOAuth/);
});
