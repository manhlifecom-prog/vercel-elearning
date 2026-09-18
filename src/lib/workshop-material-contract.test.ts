import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const migration = read("supabase/migrations/20260824130000_workshop_material_accesses.sql");
const service = read("src/lib/workshop-materials.ts");
const viewer = read("src/app/tailieu/[shortId]/viewer.tsx");
const permanentViewer = read("src/app/tailieu/page.tsx");
const permanentManifest = read("src/lib/permanent-parent-material.ts");
const repeatingCountdown = read("src/app/tailieu/repeating-countdown.tsx");
const publicApi = read("src/app/tailieu/[shortId]/data/route.ts");
const nextConfig = read("next.config.ts");

test("workshop access is service-role only, occurrence scoped and opaque", () => {
  assert.match(migration, /unique index[\s\S]*project_id, run_key/i);
  assert.match(migration, /enable row level security/i);
  assert.match(migration, /revoke all[\s\S]*anon, authenticated/i);
  assert.match(migration, /short_id text not null unique/);
  assert.match(service, /TVT_FREE_GIFT_COURSE_ID/);
  assert.equal((service.match(/requiredInitialRevision\(input\.revision\)/g) || []).length, 2);
  assert.doesNotMatch(service, /getCourseDetail/);
});

test("the sale material URL is permanent and independent from workshop expiry", () => {
  assert.match(permanentViewer, /PERMANENT_PARENT_MATERIAL_MANIFEST/);
  assert.match(permanentViewer, /RepeatingSevenDayCountdown/);
  assert.doesNotMatch(permanentViewer, /Sale|nội bộ/i);
  assert.match(permanentViewer, /href="https:\/\/thayvinhtoan\.vn\/mathcoaching"/);
  assert.match(permanentViewer, /Tìm hiểu Math Coaching/);
  assert.match(repeatingCountdown, /Khi về 0, đồng hồ tự bắt đầu lại 7 ngày/);
  assert.match(repeatingCountdown, /Link và tài liệu không bị khóa/);
  assert.doesNotMatch(permanentViewer, /expiresAt|runKey/);
  assert.doesNotMatch(permanentManifest, /expiresAt|runKey|workshop_material_accesses/);
  assert.equal((permanentManifest.match(/lesson\("tvt-free-secret-gifts-lesson-/g) || []).length, 8);
});

test("activation is first-send idempotent and public API closes expired access", () => {
  assert.match(service, /if \(current\.status === "active" \|\| current\.status === "expired"\) return current/);
  assert.match(service, /first_sent_job_id: jobId/);
  assert.match(service, /computeWorkshopMaterialExpiry\(sentAt\)/);
  assert.match(publicApi, /status: 410/);
  assert.match(publicApi, /noindex, nofollow, noarchive/);
  assert.match(viewer, /Đăng ký hội thảo tiếp theo/);
  assert.match(viewer, /Thời gian xem còn lại/);
  assert.match(nextConfig, /assetPrefix:[\s\S]*https:\/\/onthi\.thayvinhtoan\.vn\/hoc/);
});
