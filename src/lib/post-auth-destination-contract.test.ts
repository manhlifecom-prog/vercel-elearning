import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const files = [
  "../app/page.tsx",
  "../app/login/page.tsx",
  "../app/actions.ts",
  "../app/auth/password/route.ts",
  "../app/auth/register/route.ts",
  "../app/auth/callback/route.ts",
  "../app/auth/recovery/verify/route.ts",
].map((path) => readFileSync(new URL(path, import.meta.url), "utf8"));

test("every successful public authentication flow opens the secret gift video", () => {
  for (const source of files) {
    assert.match(source, /freeGiftLearningUrl\(\)/);
    assert.doesNotMatch(source, /membershipUrl\("\/courses"\)/);
  }
});
