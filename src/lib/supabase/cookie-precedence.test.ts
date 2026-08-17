import assert from "node:assert/strict";
import test from "node:test";
import { createPreferredCookieJar, parsePreferredRequestCookies } from "./cookie-precedence";

test("the most specific same-name raw request cookie wins", () => {
  const jar = createPreferredCookieJar(
    "tvt-elearning-auth-v2-code-verifier=current-hoc-verifier; tvt-public-auth-flow-v1=request-id; tvt-elearning-auth-v2-code-verifier=stale-root-verifier",
  );

  assert.equal(jar.get("tvt-elearning-auth-v2-code-verifier"), "current-hoc-verifier");
  assert.equal(jar.get("tvt-public-auth-flow-v1"), "request-id");
});

test("raw request cookies preserve encoded verifier values", () => {
  assert.deepEqual(parsePreferredRequestCookies("pkce=base64%2Dverifier%3D%3D"), [
    { name: "pkce", value: "base64-verifier==" },
  ]);
});
