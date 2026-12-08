import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file: string) => fs.readFileSync(path.join(root, file), "utf8");

test("AI-only menu: Thầy Vinh AI, Tài khoản, Giáo án AI (staff); old student routes redirect to /ai", () => {
  const nav = read("src/components/WorkspaceNav.tsx");
  for (const route of ["/ai", "/profile", "/admin/ai"]) assert.match(nav, new RegExp(`"${route.replace(/\//g, "\\/")}"`));
  for (const route of ["/dashboard", "/courses", "/catalog", "/products", "/support", "/notifications"]) {
    assert.doesNotMatch(nav, new RegExp(`"${route.replace(/\//g, "\\/")}"`));
  }
  const config = read("next.config.ts");
  for (const route of ["/", "/catalog", "/courses", "/dashboard", "/learn/:path*", "/products", "/progress", "/tests", "/materials/:path*", "/notifications", "/support"]) {
    assert.ok(config.includes(`"${route}"`), `redirect for ${route}`);
  }
  assert.match(config, /destination: "\/ai"/);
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
