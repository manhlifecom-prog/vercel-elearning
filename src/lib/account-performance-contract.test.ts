import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const courses = readFileSync(new URL("../app/courses/page.tsx", import.meta.url), "utf8");
const account = readFileSync(new URL("../app/tai-khoan/page.tsx", import.meta.url), "utf8");
const vercel = JSON.parse(readFileSync(new URL("../../vercel.json", import.meta.url), "utf8"));

test("course detail data is never prefetched from the dashboard", () => {
  assert.match(courses, /prefetch=\{false\}/);
  assert.doesNotMatch(courses, /prefetch(?:>|=\{true\})/);
});

test("the legacy account page redirects to the embedded root account section", () => {
  assert.match(account, /redirect\(publicAccountUrl/);
  assert.doesNotMatch(account, /<form|\/hoc\/auth\/password|\/hoc\/auth\/register/);
});

test("functions run next to the Singapore Supabase project", () => {
  assert.deepEqual(vercel.regions, ["sin1"]);
});
