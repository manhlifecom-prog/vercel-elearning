import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(new URL("../supabase/migrations/20260801090000_tvt_membership_access_model.sql", import.meta.url), "utf8");
const rlsMigration = readFileSync(new URL("../supabase/migrations/20260801113000_tvt_membership_rls_hardening.sql", import.meta.url), "utf8");
const entitlementBoundaryMigration = readFileSync(new URL("../supabase/migrations/20260801120000_tvt_entitlement_basis_boundary.sql", import.meta.url), "utf8");
const freeCatalogMigration = readFileSync(new URL("../supabase/migrations/20260801121000_tvt_free_secret_catalog.sql", import.meta.url), "utf8");
const membership = readFileSync(new URL("../src/lib/membership.ts", import.meta.url), "utf8");
const memberService = readFileSync(new URL("../src/lib/members.ts", import.meta.url), "utf8");
const paidProductContract = readFileSync(new URL("../src/lib/paid-product-contract.ts", import.meta.url), "utf8");
const paidProductReadiness = readFileSync(new URL("../src/lib/paid-product-readiness.ts", import.meta.url), "utf8");
const paidProductReadinessRoute = readFileSync(new URL("../src/app/api/integrations/crm/products/math-coaching-video-199k/readiness/route.ts", import.meta.url), "utf8");
const dataService = readFileSync(new URL("../src/lib/data.ts", import.meta.url), "utf8");
const publicPage = readFileSync(new URL("../src/app/page.tsx", import.meta.url), "utf8");
const actions = readFileSync(new URL("../src/app/actions.ts", import.meta.url), "utf8");
const callback = readFileSync(new URL("../src/app/auth/callback/route.ts", import.meta.url), "utf8");
const appShell = readFileSync(new URL("../src/components/AppShell.tsx", import.meta.url), "utf8");
const appOrigin = readFileSync(new URL("../src/lib/app-origin.ts", import.meta.url), "utf8");
const learningRouting = readFileSync(new URL("../src/lib/learning-routing.ts", import.meta.url), "utf8");
const learnPage = readFileSync(new URL("../src/app/learn/[courseId]/page.tsx", import.meta.url), "utf8");
const learningPlayer = readFileSync(new URL("../src/components/LearningPlayer.tsx", import.meta.url), "utf8");
const nextConfig = readFileSync(new URL("../next.config.ts", import.meta.url), "utf8");
const auth = readFileSync(new URL("../src/lib/auth.ts", import.meta.url), "utf8");
const supabaseServer = readFileSync(new URL("../src/lib/supabase/server.ts", import.meta.url), "utf8");
const supabaseConfig = readFileSync(new URL("../src/lib/supabase/config.ts", import.meta.url), "utf8");
const authProxy = readFileSync(new URL("../src/proxy.ts", import.meta.url), "utf8");
const loginForm = readFileSync(new URL("../src/components/LoginForm.tsx", import.meta.url), "utf8");
const brandedMedia = readFileSync(new URL("../src/components/BrandedMedia.tsx", import.meta.url), "utf8");
const adminConsole = readFileSync(new URL("../src/components/AdminConsole.tsx", import.meta.url), "utf8");

assert.match(migration, /access_model text not null default 'paid_entitlement'/);
assert.match(migration, /catalog_visibility text not null default 'private'/);
assert.match(migration, /tenant_key = 'thay-vinh-toan'/);
assert.match(migration, /entitlement_basis <> 'verified_payment' or payment_evidence_id is not null/);
assert.match(migration, /Paid course requires a verified or explicit admin entitlement/);
assert.match(rlsMigration, /is_active_tvt_elearning_identity/);
assert.match(rlsMigration, /profile\.status = 'active'/);
assert.match(rlsMigration, /enrollment\.tenant_key = 'thay-vinh-toan'/);
assert.match(rlsMigration, /progress_insert_own/);

const entitlementHelper = entitlementBoundaryMigration.match(
  /create or replace function public\.tvt_elearning_entitlement_matches[\s\S]*?as \$\$([\s\S]*?)\$\$;/i,
);
assert.ok(entitlementHelper, "Missing the central entitlement/access-model helper");

const freeEntitlements = entitlementHelper[1].match(
  /when 'free_membership' then\s+p_entitlement_basis in \(([^)]*)\)/i,
);
const paidEntitlements = entitlementHelper[1].match(
  /when 'paid_entitlement' then\s+p_entitlement_basis in \(([^)]*)\)/i,
);
assert.ok(freeEntitlements, "Missing free-membership entitlement mapping");
assert.ok(paidEntitlements, "Missing paid-entitlement mapping");

const quotedValues = (value) => [...value.matchAll(/'([^']+)'/g)].map((match) => match[1]);
assert.deepEqual(
  quotedValues(freeEntitlements[1]),
  ["free_membership", "admin_manual", "legacy"],
);
assert.deepEqual(
  quotedValues(paidEntitlements[1]),
  ["verified_payment", "admin_manual", "legacy"],
);
assert.doesNotMatch(freeEntitlements[1], /verified_payment/);
assert.doesNotMatch(paidEntitlements[1], /free_membership/);
assert.match(entitlementBoundaryMigration, /new\.entitlement_basis = 'verified_payment'[\s\S]*?new\.payment_evidence_id is null/);
assert.match(entitlementBoundaryMigration, /Enrollment entitlement does not match the course access model/);
assert.match(
  entitlementBoundaryMigration,
  /create or replace function public\.tvt_elearning_entitlement_matches_course[\s\S]*?security definer[\s\S]*?course\.tenant_key = 'thay-vinh-toan'[\s\S]*?course\.status = 'active'/i,
);

const policyNames = [
  "courses_select_enrolled",
  "sections_select_enrolled",
  "lessons_select_enrolled",
  "video_assets_select_enrolled",
  "enrollments_select_own",
  "progress_select_own",
  "progress_insert_own",
  "progress_update_own",
];

function policyBlock(sql, policyName) {
  const start = sql.indexOf(`create policy "${policyName}"`);
  assert.notEqual(start, -1, `Missing RLS policy ${policyName}`);
  const next = sql.indexOf("\ndrop policy", start + 1);
  return sql.slice(start, next === -1 ? sql.length : next);
}

for (const policyName of policyNames) {
  const block = policyBlock(entitlementBoundaryMigration, policyName);
  assert.match(
    block,
    /public\.tvt_elearning_entitlement_matches(?:_course)?\(/,
    `${policyName} does not enforce the entitlement boundary`,
  );
}
assert.equal(
  (policyBlock(entitlementBoundaryMigration, "progress_update_own")
    .match(/public\.tvt_elearning_entitlement_matches\(/g) || []).length,
  2,
  "Progress updates must validate access in both USING and WITH CHECK",
);
assert.doesNotMatch(
  policyBlock(entitlementBoundaryMigration, "enrollments_select_own"),
  /from public\.elearning_courses/,
  "Enrollment RLS must avoid the courses-to-enrollments recursion",
);

const courseInsert = freeCatalogMigration.match(
  /insert into public\.elearning_courses[\s\S]*?updated_at = now\(\);/i,
);
assert.ok(courseInsert, "Missing free course seed");
assert.match(courseInsert[0], /'tvt-free-secret-gifts'/);
assert.match(courseInsert[0], /'Bí mật giúp con giỏi Toán'/);
assert.match(courseInsert[0], /'free_membership'/);
assert.match(courseInsert[0], /'public'/);
assert.match(courseInsert[0], /'https:\/\/thayvinhtoan\.vn\/mathcoaching'/);
assert.match(courseInsert[0], /6650c63f9fbc2e75c26ce8d0\.jpeg/);

const sectionInsert = freeCatalogMigration.match(
  /insert into public\.elearning_sections[\s\S]*?updated_at = now\(\);/i,
);
assert.ok(sectionInsert, "Missing free course sections");
const sectionIds = [...sectionInsert[0].matchAll(/'tvt-free-secret-gifts-(parent|student|story)'/g)]
  .map((match) => match[1]);
assert.deepEqual(sectionIds, ["parent", "student", "story"]);

const lessonInsert = freeCatalogMigration.match(
  /insert into public\.elearning_lessons[\s\S]*?updated_at = now\(\);/i,
);
assert.ok(lessonInsert, "Missing free course lessons");
const lessonValues = lessonInsert[0].slice(0, lessonInsert[0].indexOf("on conflict"));
const lessonIds = [...lessonValues.matchAll(/'tvt-free-secret-gifts-lesson-(0[1-8])'/g)]
  .map((match) => match[1]);
assert.deepEqual(
  lessonIds,
  ["01", "02", "03", "04", "05", "06", "07", "08"],
  "The published free course must contain exactly the eight verified lessons",
);

const verifiedMedia = [
  "676b9050540e17133a5f363b.mp4",
  "13dc7344503a4431a596f1f8ff271438",
  "3f892b85428444bb8251c30d82c1b9c4",
  "zlpeni13pq",
  "0nwzid1068",
  "x1cev69hln",
  "pk0nm3xlu0",
  "pz4tj8147w",
];
for (const mediaId of verifiedMedia) {
  assert.ok(lessonValues.includes(mediaId), `Missing verified media ${mediaId}`);
}
assert.equal(
  (lessonValues.match(/'\/materials\/9-buoc-hoc-toan'/g) || []).length,
  2,
  "Only the method and nine-step lessons should expose the protected material link",
);
assert.match(lessonValues, /'file',[\s\S]*?676b9050540e17133a5f363b\.mp4/);
assert.equal((lessonValues.match(/'loom'/g) || []).length, 2);
assert.equal((lessonValues.match(/'wistia'/g) || []).length, 5);
assert.doesNotMatch(freeCatalogMigration, /3gklb8g3sq|dQw4w9WgXcQ|jNQXAC9IVRw/);
assert.doesNotMatch(freeCatalogMigration, /\b(?:Zoom|Zalo|Brisky|199K)\b/i);
assert.doesNotMatch(freeCatalogMigration, /['"]\/tailieu(?:\/|['"])/i);
assert.doesNotMatch(freeCatalogMigration, /\bdelete\s+from\b/i);
assert.match(freeCatalogMigration, /update public\.elearning_lessons[\s\S]*?status = 'archived'[\s\S]*?course_id = 'tvt-free-secret-gifts'/i);
assert.match(freeCatalogMigration, /update public\.elearning_sections[\s\S]*?status = 'archived'[\s\S]*?course_id = 'tvt-free-secret-gifts'/i);

assert.match(membership, /\.eq\("access_model", "free_membership"\)/);
assert.match(membership, /TVT_FREE_GIFT_COURSE_ID = "tvt-free-secret-gifts"/);
assert.match(membership, /activation_source: "free_membership"/);
assert.match(membership, /onConflict: "email,course_id"/);
assert.match(memberService, /source === "crm_auto".*verifiedPayment/s);
assert.match(memberService, /\.eq\("access_model", "paid_entitlement"\)/);
assert.match(memberService, /TVT_VIP_199K_COURSE_ID = "tvt-vip-3-zoom-replays-video-12m"/);
assert.match(memberService, /chưa đủ 3 replay và video chuyên sâu đã xác minh/);
assert.match(memberService, /product === "math_coaching_video_199k"/);
assert.match(memberService, /resolveMathCoachingVideo199kReadiness\(client\)/);
assert.doesNotMatch(memberService, /\.neq\("id", TVT_VIP_199K_COURSE_ID\)/);
assert.match(paidProductContract, /TVT_MATH_COACHING_VIDEO_199K_ENTITLEMENT_MAP/);
assert.match(paidProductContract, /requiredLessonIds/);
assert.match(paidProductContract, /course_missing_or_inactive/);
assert.match(paidProductContract, /required_lesson_asset_unusable/);
assert.match(paidProductReadiness, /\.in\("id", courseIds\)/);
assert.match(paidProductReadiness, /\.in\("id", lessonIds\)/);
assert.match(paidProductReadiness, /elearning_video_assets/);
assert.match(paidProductReadinessRoute, /status: readiness\.ready \? 200 : 503/);
assert.match(paidProductReadinessRoute, /timingSafeEqual/);
assert.match(memberService, /entitlementVerification: paidSelection\?\.verification/);
assert.match(memberService, /exactExistingPaidOrderEntitlement/);
assert.match(memberService, /cần audit, không tự ghi đè/);
assert.match(dataService, /if \(!\(await hasCourseAccess\(client, user, payload\.courseId\)\)\)/);
assert.match(dataService, /entitlement_basis: "admin_manual"/);
assert.match(publicPage, /publicAccountUrl/);
assert.match(publicPage, /defaultLearningUrl\(\)/);
assert.doesNotMatch(publicPage, /membership-site|<main/);
assert.doesNotMatch(publicPage, /fetch\([^)]*(lead|order|payment)/i);
assert.match(actions, /membershipUrl\("\/auth\/callback"\)/);
assert.match(callback, /postLoginUrl\(returnTo\)/);
assert.match(learningRouting, /TVT_DEFAULT_LEARNING_COURSE_ID = "tvt-free-secret-gifts"/);
assert.match(learningRouting, /normalizeLearningReturnPath/);
assert.match(learnPage, /getDashboard\(user\)/);
assert.match(learnPage, /getLessonFavoriteState\(user, courseId\)/);
assert.match(learningPlayer, /CourseLibraryDialog/);
assert.match(learningPlayer, /canonicalCourseSalesUrl/);
assert.match(appOrigin, /https:\/\/onthi\.thayvinhtoan\.vn/);
assert.match(appOrigin, /TVT_MEMBERSHIP_BASE_PATH = "\/hoc"/);
assert.match(nextConfig, /basePath: "\/hoc"/);
assert.match(nextConfig, /source: "\/hoc"[\s\S]*?value: "thayvinhtoan\.vn"[\s\S]*?destination: "https:\/\/onthi\.thayvinhtoan\.vn\/hoc"/);
assert.match(nextConfig, /source: "\/hoc"[\s\S]*?value: "vercel-elearning\.vercel\.app"[\s\S]*?destination: "https:\/\/onthi\.thayvinhtoan\.vn\/hoc"/);
assert.match(auth, /path: TVT_MEMBERSHIP_BASE_PATH/);
assert.match(auth, /expireCookie\(cookieStore, EXCLUSIVE_SESSION_COOKIE, "\/"\)/);
assert.match(supabaseServer, /cookieOptions:\s*TVT_SUPABASE_COOKIE_OPTIONS/);
assert.match(supabaseServer, /clearSupabaseAuthCookies/);
assert.match(supabaseServer, /name\.startsWith\(TVT_SUPABASE_AUTH_COOKIE\)/);
assert.match(supabaseConfig, /TVT_SUPABASE_AUTH_COOKIE = "tvt-elearning-auth-v2"/);
assert.match(supabaseConfig, /path: TVT_MEMBERSHIP_BASE_PATH/);
assert.match(authProxy, /await supabase\.auth\.getClaims\(\)/);
assert.match(authProxy, /matcher: \["\/hoc\/:path\*"\]/);
assert.doesNotMatch(authProxy, /NextResponse\.(?:redirect|rewrite)/);
assert.match(actions, /await clearSupabaseAuthCookies\(\);[\s\S]*?signInWithOAuth/);
assert.match(actions, /redirect\(postLoginUrl\(await consumeLearningReturnIntent\(\)\)\)/);
assert.doesNotMatch(appOrigin, /bimat\.thayvinhtoan\.vn/);
assert.doesNotMatch(appShell, /CLB Toán Sơ Đồ|onthi\.thayvinhtoan\.vn/);
assert.match(loginForm, /Đăng ký miễn phí/);
assert.match(loginForm, /Đăng nhập bằng Google/);
assert.match(loginForm, /Đăng ký bằng Google/);
assert.match(brandedMedia, /676832267e6211ee44b0be4a\.jpeg/);
assert.match(brandedMedia, /cdn\\\.loom\\\.com\\\/sessions\\\/thumbnails/);
assert.doesNotMatch(adminConsole, /event\.currentTarget\.reset\(\)/);
assert.match(adminConsole, /await adminListEnrollmentsAction\(courseId, "", 50, 0\)/);
assert.match(adminConsole, /timeZone: "Asia\/Ho_Chi_Minh"/);

console.log("TVT membership contract: PASS");
