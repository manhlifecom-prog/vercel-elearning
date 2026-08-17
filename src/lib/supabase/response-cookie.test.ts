import assert from "node:assert/strict";
import test from "node:test";
import { appendResponseCookie } from "./response-cookie";

test("same-name cookies at root and /hoc remain separate response headers", () => {
  const headers = new Headers();
  appendResponseCookie(headers, {
    name: "tvt-elearning-auth-v2-code-verifier",
    value: "new-verifier",
    options: { httpOnly: true, path: "/hoc", sameSite: "lax", secure: true },
  });
  appendResponseCookie(headers, {
    name: "tvt-elearning-auth-v2-code-verifier",
    value: "",
    options: { expires: new Date(0), maxAge: 0, path: "/", sameSite: "lax", secure: true },
  });

  const cookies = headers.getSetCookie();
  assert.equal(cookies.length, 2);
  assert.match(cookies[0], /new-verifier.*Path=\/hoc/);
  assert.match(cookies[1], /Max-Age=0.*Path=\//);
});
