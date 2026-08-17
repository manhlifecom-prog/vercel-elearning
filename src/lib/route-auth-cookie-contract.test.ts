import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const routeCookies = readFileSync(new URL("./supabase/route.ts", import.meta.url), "utf8");
const auth = readFileSync(new URL("./auth.ts", import.meta.url), "utf8");
const publicAuthServer = readFileSync(new URL("./public-auth-server.ts", import.meta.url), "utf8");
const password = readFileSync(new URL("../app/auth/password/route.ts", import.meta.url), "utf8");
const register = readFileSync(new URL("../app/auth/register/route.ts", import.meta.url), "utf8");
const google = readFileSync(new URL("../app/auth/google/route.ts", import.meta.url), "utf8");
const callback = readFileSync(new URL("../app/auth/callback/route.ts", import.meta.url), "utf8");
const recoveryVerify = readFileSync(new URL("../app/auth/recovery/verify/route.ts", import.meta.url), "utf8");
const proxy = readFileSync(new URL("../proxy.ts", import.meta.url), "utf8");

test("route auth buffers Supabase cookies and applies them to the returned response", () => {
  assert.match(routeCookies, /request\.headers\.get\("cookie"\)/);
  assert.match(routeCookies, /createPreferredCookieJar\(request\.headers\.get\("cookie"\)\)/);
  assert.match(routeCookies, /setAll\(cookiesToSet, headers\)/);
  assert.match(routeCookies, /appendResponseCookie\(response\.headers, \{ name, value, options \}\)/);
  assert.doesNotMatch(routeCookies, /response\.cookies\.set\(name, value, options\)/);
  assert.match(routeCookies, /private, no-cache, no-store, must-revalidate/);
  assert.match(routeCookies, /name\.startsWith\(TVT_SUPABASE_AUTH_COOKIE\)/);
});

test("password and registration attach auth plus exclusive-session cookies before redirect", () => {
  for (const route of [password, register, recoveryVerify]) {
    assert.match(route, /createRouteSupabaseClient\(request\)/);
    assert.match(route, /getAuthenticatedProfileFromClient\(supabase\)/);
    assert.match(route, /activatePublicLearningSession\(user, requestCheck\.requestId, response\.cookies\)/);
    assert.match(route, /return routeAuth\.apply\((?:trace\.apply\()?response/);
    assert.doesNotMatch(route, /clearSupabaseAuthCookies/);
  }
  assert.match(auth, /cookieWriter\?: SessionCookieWriter/);
  assert.match(publicAuthServer, /registerExclusiveStudentSession\(user, requestId, cookieWriter\)/);
});

test("Google PKCE and callback cookies use the same explicit response path", () => {
  assert.match(google, /routeAuth\.apply\((?:trace\.apply\()?response/);
  assert.match(google, /response\.cookies\.set\(PUBLIC_AUTH_FLOW_COOKIE/);
  assert.match(callback, /exchangeCodeForSession\(code\)/);
  assert.match(callback, /activatePublicLearningSession\(user, requestId, response\.cookies\)/);
  assert.match(callback, /return routeAuth\.apply\((?:trace\.apply\()?response/);
});

test("the auth refresh proxy forwards Supabase cache-control headers", () => {
  assert.match(proxy, /setAll\(cookiesToSet, headers\)/);
  assert.match(proxy, /Object\.entries\(headers\)/);
  assert.match(proxy, /response\.headers\.set\(name, value\)/);
});
