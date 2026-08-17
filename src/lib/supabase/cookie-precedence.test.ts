import assert from "node:assert/strict";
import test from "node:test";
import { createPreferredCookieJar } from "./cookie-precedence";

test("the most specific same-name request cookie wins", () => {
  const jar = createPreferredCookieJar([
    { name: "tvt-elearning-auth-v2-code-verifier", value: "current-hoc-verifier" },
    { name: "tvt-elearning-auth-v2-code-verifier", value: "stale-root-verifier" },
    { name: "tvt-public-auth-flow-v1", value: "request-id" },
  ]);

  assert.equal(jar.get("tvt-elearning-auth-v2-code-verifier"), "current-hoc-verifier");
  assert.equal(jar.get("tvt-public-auth-flow-v1"), "request-id");
});
