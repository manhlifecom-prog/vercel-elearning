import assert from "node:assert/strict";
import test from "node:test";
import { publicAccountUrl } from "./app-origin";
import {
  LEGACY_PUBLIC_AUTH_CONTRACT_VERSION,
  PUBLIC_AUTH_CONTRACT_VERSION,
  allowedPublicAuthOrigin,
  isAcceptableExistingPassword,
  isAcceptablePublicPassword,
  normalizePublicEmail,
  normalizeRecoveryOtp,
  validatePublicAuthRequest,
} from "./public-auth";

function authRequest(origin = "https://thayvinhtoan.vn", fetchSite = "same-site") {
  return new Request("https://thayvinhtoan.vn/hoc/auth/password", {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      origin,
      "sec-fetch-site": fetchSite,
    },
  });
}

function loginForm(requestId = "2c62f467-d504-48ba-81a2-e2ee95ed2679") {
  const data = new FormData();
  data.set("auth_contract", PUBLIC_AUTH_CONTRACT_VERSION);
  data.set("intent", "login");
  data.set("auth_request_id", requestId);
  data.set("company_website", "");
  return data;
}

test("public auth accepts only the canonical same-site production surfaces", () => {
  assert.equal(allowedPublicAuthOrigin("https://thayvinhtoan.vn", true), true);
  assert.equal(allowedPublicAuthOrigin("https://vercel-elearning-abc123-manhlifecom-7622s-projects.vercel.app", true), true);
  assert.equal(allowedPublicAuthOrigin("https://www.thayvinhtoan.vn", true), true);
  assert.equal(allowedPublicAuthOrigin("https://thayvinhtoan.vn", true), true);
  assert.equal(allowedPublicAuthOrigin("https://attacker.example", true), false);
  assert.equal(allowedPublicAuthOrigin("http://localhost:3000", true), false);
  assert.equal(allowedPublicAuthOrigin("http://localhost:3000", false), true);
});

test("same-site form contract preserves a stable browser request id", () => {
  const result = validatePublicAuthRequest(authRequest(), loginForm(), "login");
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.requestId, "2c62f467-d504-48ba-81a2-e2ee95ed2679");
});

test("v2 is current while v1 remains accepted during migration", () => {
  assert.equal(PUBLIC_AUTH_CONTRACT_VERSION, "tvt-public-auth-v2");
  const legacy = loginForm();
  legacy.set("auth_contract", LEGACY_PUBLIC_AUTH_CONTRACT_VERSION);
  assert.equal(validatePublicAuthRequest(authRequest(), legacy, "login").ok, true);
});

test("cross-site, stale-contract, wrong-intent and honeypot submissions fail closed", () => {
  assert.deepEqual(validatePublicAuthRequest(authRequest("https://attacker.example", "cross-site"), loginForm(), "login"), {
    ok: false,
    status: 403,
    reason: "invalid_origin",
  });

  const stale = loginForm();
  stale.set("auth_contract", "tvt-public-auth-v0");
  assert.equal(validatePublicAuthRequest(authRequest(), stale, "login").ok, false);

  const wrongIntent = loginForm();
  wrongIntent.set("intent", "register");
  assert.equal(validatePublicAuthRequest(authRequest(), wrongIntent, "login").ok, false);

  const bot = loginForm();
  bot.set("company_website", "spam.example");
  assert.equal(validatePublicAuthRequest(authRequest(), bot, "login").ok, false);
});

test("new password policy is stronger without rejecting legacy login passwords", () => {
  assert.equal(isAcceptablePublicPassword("1234567"), false);
  assert.equal(isAcceptablePublicPassword("12345678"), true);
  assert.equal(isAcceptableExistingPassword("old"), true);
  assert.equal(normalizePublicEmail("  Parent@Example.COM "), "parent@example.com");
  assert.equal(normalizePublicEmail("not-an-email"), "");
  assert.equal(normalizeRecoveryOtp(" 123 456 "), "123456");
  assert.equal(normalizeRecoveryOtp("12345"), "");
  assert.equal(normalizeRecoveryOtp("12345a"), "");
});

test("recovery intents reuse the same origin, contract and honeypot checks", () => {
  const recovery = loginForm();
  recovery.set("intent", "recovery");
  assert.equal(validatePublicAuthRequest(authRequest(), recovery, "recovery").ok, true);
  assert.equal(validatePublicAuthRequest(authRequest("https://attacker.example"), recovery, "recovery").ok, false);

  const verify = loginForm();
  verify.set("intent", "recovery_verify");
  assert.equal(validatePublicAuthRequest(authRequest(), verify, "recovery_verify").ok, true);
  verify.set("company_website", "bot.example");
  assert.equal(validatePublicAuthRequest(authRequest(), verify, "recovery_verify").ok, false);
});

test("public account redirects allow only known reasons and never accept an open redirect", () => {
  assert.equal(
    publicAccountUrl({ mode: "login", reason: "concurrent" }),
    "https://onthi.thayvinhtoan.vn/?mode=login&auth=concurrent#tai-khoan",
  );
  assert.equal(
    publicAccountUrl({ mode: "login", reason: "https://attacker.example" }),
    "https://onthi.thayvinhtoan.vn/?mode=login#tai-khoan",
  );
});
