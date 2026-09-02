import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const members = readFileSync(new URL("./members.ts", import.meta.url), "utf8");
const types = readFileSync(new URL("./types.ts", import.meta.url), "utf8");
const route = readFileSync(
  new URL("../app/api/integrations/crm/members/route.ts", import.meta.url),
  "utf8",
);
const paidProductContract = readFileSync(new URL("./paid-product-contract.ts", import.meta.url), "utf8");
const paidProductReadiness = readFileSync(new URL("./paid-product-readiness.ts", import.meta.url), "utf8");
const readinessRoute = readFileSync(
  new URL("../app/api/integrations/crm/products/math-coaching-video-199k/readiness/route.ts", import.meta.url),
  "utf8",
);
const paidSelectorStart = members.indexOf("async function paidMembershipCourses");
const paidSelectorEnd = members.indexOf("\nfunction accessState", paidSelectorStart);
const paidMembershipCourseSelector = members.slice(paidSelectorStart, paidSelectorEnd);

test("verified childless purchase uses an explicit paid-membership scope", () => {
  assert.match(types, /entitlementScope\?: "grade" \| "paid_membership"/);
  assert.match(types, /entitlementProduct\?: "math_coaching_video_199k" \| "webinar_vip_199k"/);
  assert.match(types, /entitlementVerification\?:/);
  assert.match(types, /exactProductAssetsVerified: true/);
  assert.match(route, /body\.entitlementScope === "paid_membership"/);
  assert.match(members, /entitlementScope === "paid_membership" && source !== "crm_auto"/);
  assert.match(members, /source === "crm_auto" && \(!input\.verifiedPayment/);
  assert.match(members, /paymentEvidenceId/);
});

test("webinar VIP grants only the exact course after all required assets exist", () => {
  assert.ok(paidSelectorStart >= 0 && paidSelectorEnd > paidSelectorStart);
  assert.match(paidMembershipCourseSelector, /\.eq\("tenant_key", "thay-vinh-toan"\)/);
  assert.match(paidMembershipCourseSelector, /\.eq\("access_model", "paid_entitlement"\)/);
  assert.match(paidMembershipCourseSelector, /\.eq\("status", "active"\)/);
  assert.match(paidMembershipCourseSelector, /\.eq\("id", TVT_VIP_199K_COURSE_ID\)/);
  assert.match(paidMembershipCourseSelector, /TVT_VIP_199K_REQUIRED_LESSON_IDS/);
  assert.match(members, /tvt-vip-replay-01/);
  assert.match(members, /tvt-vip-replay-02/);
  assert.match(members, /tvt-vip-replay-03/);
  assert.match(members, /tvt-vip-specialized-01/);
  assert.match(paidMembershipCourseSelector, /missingAssets\.length/);
  assert.match(paidMembershipCourseSelector, /chưa đủ 3 replay và video chuyên sâu đã xác minh/);
  assert.match(members, /entitlementProduct === "webinar_vip_199k"/);
  assert.match(members, /entitlementScope === "paid_membership"[\s\S]*?paidMembershipCourses\(client, entitlementProduct\)/);
  assert.match(members, /entitlement_basis: entitlementBasis/);
  assert.match(members, /payment_evidence_id: source === "crm_auto" \? paymentEvidenceId : null/);
});

test("Math Coaching Video 199K grants only its exact configured mapping after asset readiness", () => {
  assert.match(route, /body\.entitlementProduct === "webinar_vip_199k"[\s\S]*?: "math_coaching_video_199k"/);
  assert.match(paidMembershipCourseSelector, /product === "math_coaching_video_199k"/);
  assert.match(paidMembershipCourseSelector, /resolveMathCoachingVideo199kReadiness\(client\)/);
  assert.match(paidMembershipCourseSelector, /if \(!readiness\.ready\) throw new Error\(readiness\.message\)/);
  assert.match(paidMembershipCourseSelector, /exactProductAssetsVerified: true as const/);
  assert.doesNotMatch(paidMembershipCourseSelector, /\.neq\("id", TVT_VIP_199K_COURSE_ID\)/);
  assert.doesNotMatch(paidMembershipCourseSelector, /\.order\("sort_order", \{ ascending: true \}\)/);
  assert.match(paidProductContract, /TVT_MATH_COACHING_VIDEO_199K_ENTITLEMENT_MAP/);
  assert.match(paidProductContract, /requiredLessonIds/);
  assert.match(paidProductContract, /course_missing_or_inactive/);
  assert.match(paidProductContract, /required_lesson_missing_or_inactive/);
  assert.match(paidProductContract, /required_lesson_asset_unusable/);
  assert.match(paidProductReadiness, /\.in\("id", courseIds\)/);
  assert.match(paidProductReadiness, /\.in\("id", lessonIds\)/);
  assert.match(paidProductReadiness, /elearning_video_assets/);
  assert.match(readinessRoute, /status: readiness\.ready \? 200 : 503/);
  assert.match(readinessRoute, /Cache-Control": "no-store"/);
  assert.match(readinessRoute, /timingSafeEqual/);
  assert.match(members, /entitlementVerification: paidSelection\?\.verification/);
  assert.match(members, /exactExistingPaidOrderEntitlement/);
  assert.match(members, /cần audit, không tự ghi đè/);
});

test("paid membership cannot fall back to demo or placeholder access", () => {
  assert.match(members, /!isSupabaseConfigured\(\)[\s\S]*?entitlementScope === "paid_membership"[\s\S]*?throw new Error/);
  assert.doesNotMatch(members, /courseIds:\s*entitlementScope === "paid_membership"/);
});

test("normal grade-scoped activation accepts one or more valid grades", () => {
  assert.match(types, /grades\?: number\[\]/);
  assert.match(members, /normalizeGrades\(input\.grades, input\.currentGrade\)/);
  assert.match(members, /paidSelection\?\.courses \|\| await gradeCourses\(client, selectedGrades\)/);
});
