import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const auth = readFileSync(new URL("./auth.ts", import.meta.url), "utf8");
const publicHome = readFileSync(new URL("../../../deploy-static/index.html", import.meta.url), "utf8");

test("a replaced opaque learning lease is reported as a concurrent device", () => {
  const access = auth.slice(
    auth.indexOf("export const getMembershipAccess"),
    auth.indexOf("async function resolveAuthenticatedProfile"),
  );
  assert.match(access, /if \(!sessionId\).*denialReason: "auth_required"/s);
  assert.match(access, /if \(!result\.data\).*denialReason: "concurrent"/s);
});

test("the live lesson heartbeat distinguishes a displaced lease", () => {
  const heartbeat = auth.slice(
    auth.indexOf("export async function heartbeatExclusiveSession"),
    auth.indexOf("export async function clearDisplacedExclusiveSession"),
  );
  assert.match(heartbeat, /getAuthenticatedProfile\(\).*getCurrentUser\(\)/s);
  assert.match(heartbeat, /status: "displaced"/);
});

test("the main account page explains that another device replaced the session", () => {
  assert.match(publicHome, /concurrent:\['Phiên cũ đã kết thúc vì tài khoản vừa được mở ở thiết bị khác\./);
});
