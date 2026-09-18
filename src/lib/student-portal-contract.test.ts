import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file: string) => fs.readFileSync(path.join(root, file), "utf8");

test("student menu routes are real and the fake notification count is gone", () => {
  const nav = read("src/components/WorkspaceNav.tsx");
  for (const route of ["/dashboard", "/courses", "/progress", "/profile", "/notifications", "/catalog", "/products", "/support"]) {
    assert.match(nav, new RegExp(route.replace("/", "\\/")));
  }
  assert.doesNotMatch(read("src/components/AppShell.tsx"), /<span>3<\/span>|nav-count">3/);
});

test("successful login still targets the secret gift video", () => {
  assert.match(read("src/app/actions.ts"), /redirect\(freeGiftLearningUrl\(\)\)/);
});

test("notification tables are protected with RLS and explicit grants", () => {
  const migration = read("supabase/migrations/20260819174003_student_portal_features.sql");
  assert.match(migration, /enable row level security/);
  assert.match(migration, /user_id = \(select auth\.uid\(\)\)/);
  assert.match(migration, /grant select on table public\.elearning_notifications to authenticated/);
  assert.match(migration, /revoke update on table public\.elearning_profiles from authenticated/);
});
