import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const auth = readFileSync(new URL("./auth.ts", import.meta.url), "utf8");
const appOrigin = readFileSync(new URL("./app-origin.ts", import.meta.url), "utf8");

test("a replaced opaque learning lease is reported as a concurrent device", () => {
  const access = auth.slice(auth.indexOf("export const getMembershipAccess"), auth.indexOf("async function resolveAuthenticatedProfile"));
  assert.match(access, /if \(!sessionId\)[\s\S]*denialReason: "auth_required"/);
  assert.match(access, /if \(!result\.data\)[\s\S]*denialReason: "concurrent"/);
});

test("the live lesson heartbeat distinguishes a displaced lease", () => {
  const heartbeat = auth.slice(auth.indexOf("export async function heartbeatExclusiveSession"), auth.indexOf("export async function clearDisplacedExclusiveSession"));
  assert.match(heartbeat, /getAuthenticatedProfile\(\)[\s\S]*getCurrentUser\(\)/);
  assert.match(heartbeat, /status: "displaced"/);
});

test("concurrent-session recovery returns to the embedded root account section", () => {
  assert.match(appOrigin, /"concurrent"/);
  assert.match(appOrigin, /url\.hash = "tai-khoan"/);
});
