import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const members = readFileSync(new URL("./members.ts", import.meta.url), "utf8");
const types = readFileSync(new URL("./types.ts", import.meta.url), "utf8");
const route = readFileSync(
  new URL("../app/api/integrations/crm/members/route.ts", import.meta.url),
  "utf8",
);
const paidSelectorStart = members.indexOf("async function paidMembershipCourses");
const paidSelectorEnd = members.indexOf("\nfunction accessState", paidSelectorStart);
const paidMembershipCourseSelector = members.slice(paidSelectorStart, paidSelectorEnd);

test("verified childless purchase uses an explicit paid-membership scope", () => {
  assert.match(types, /entitlementScope\?: "grade" \| "paid_membership"/);
  assert.match(types, /entitlementProduct\?: "math_coaching_video_199k" \| "webinar_vip_199k"/);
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

test("legacy Math Coaching Video 199K keeps its existing course scope and excludes webinar VIP", () => {
  assert.match(route, /body\.entitlementProduct === "webinar_vip_199k"[\s\S]*?: "math_coaching_video_199k"/);
  assert.match(paidMembershipCourseSelector, /product === "math_coaching_video_199k"/);
  assert.match(paidMembershipCourseSelector, /\.neq\("id", TVT_VIP_199K_COURSE_ID\)/);
  assert.match(paidMembershipCourseSelector, /\.order\("sort_order", \{ ascending: true \}\)/);
});

test("paid membership cannot fall back to demo or placeholder access", () => {
  assert.match(members, /!isSupabaseConfigured\(\)[\s\S]*?entitlementScope === "paid_membership"[\s\S]*?throw new Error/);
  assert.doesNotMatch(members, /courseIds:\s*entitlementScope === "paid_membership"/);
});

test("normal grade-scoped activation still requires a valid grade", () => {
  assert.match(members, /entitlementScope === "paid_membership"[\s\S]*?: normalizeGrade\(Number\(input\.currentGrade\)\)/);
  assert.match(members, /: await gradeCourses\(client, Number\(currentGrade\)\)/);
});
