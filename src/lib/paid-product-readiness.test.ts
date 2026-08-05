import assert from "node:assert/strict";
import test from "node:test";
import {
  exactExistingPaidOrderEntitlement,
  evaluateMathCoachingVideo199kReadiness,
  parseMathCoachingVideo199kMapping,
  unresolvedMathCoachingVideo199kReadiness,
  type MathCoachingVideo199kMapping,
  type PaidCourseReadinessRow,
  type PaidLessonReadinessRow,
  type PaidVideoAssetReadinessRow,
} from "./paid-product-contract";

const mapping: MathCoachingVideo199kMapping = {
  product: "math_coaching_video_199k",
  version: "verified-map-v1",
  courses: [
    { courseId: "course-video-199k", requiredLessonIds: ["lesson-a", "lesson-b"] },
  ],
};

const courses: PaidCourseReadinessRow[] = [{
  id: "course-video-199k",
  title: "Khóa Video Toán 199K",
  tenant_key: "thay-vinh-toan",
  access_model: "paid_entitlement",
  status: "active",
}];

const lessons: PaidLessonReadinessRow[] = [
  {
    id: "lesson-a",
    course_id: "course-video-199k",
    status: "active",
    src: "https://www.youtube.com/watch?v=verifiedLessonA",
    embed_url: "",
    video_asset_id: null,
  },
  {
    id: "lesson-b",
    course_id: "course-video-199k",
    status: "active",
    src: "",
    embed_url: "",
    video_asset_id: "00000000-0000-4000-8000-000000000001",
  },
];

const assets: PaidVideoAssetReadinessRow[] = [{
  id: "00000000-0000-4000-8000-000000000001",
  course_id: "course-video-199k",
  lesson_id: "lesson-b",
  stream_status: "ready",
  stream_playback_url: "https://iframe.videodelivery.net/verifiedAssetB",
}];

test("unconfigured or malformed exact product mapping fails closed", () => {
  const missing = parseMathCoachingVideo199kMapping("");
  assert.equal(missing.ok, false);
  if (!missing.ok) {
    assert.equal(unresolvedMathCoachingVideo199kReadiness(missing).reasonCode, "mapping_unconfigured");
  }

  const wrongProduct = parseMathCoachingVideo199kMapping(JSON.stringify({
    product: "webinar_vip_199k",
    version: "v1",
    courses: [{ courseId: "course-video-199k", requiredLessonIds: ["lesson-a"] }],
  }));
  assert.equal(wrongProduct.ok, false);

  const missingRequiredLessons = parseMathCoachingVideo199kMapping(JSON.stringify({
    product: "math_coaching_video_199k",
    version: "v1",
    courses: [{ courseId: "course-video-199k", requiredLessonIds: [] }],
  }));
  assert.equal(missingRequiredLessons.ok, false);
});

test("mapping parser requires unique course and lesson ownership", () => {
  const duplicateCourse = parseMathCoachingVideo199kMapping(JSON.stringify({
    product: "math_coaching_video_199k",
    version: "v1",
    courses: [
      { courseId: "course-video-199k", requiredLessonIds: ["lesson-a"] },
      { courseId: "course-video-199k", requiredLessonIds: ["lesson-b"] },
    ],
  }));
  assert.equal(duplicateCourse.ok, false);

  const duplicateLesson = parseMathCoachingVideo199kMapping(JSON.stringify({
    product: "math_coaching_video_199k",
    version: "v1",
    courses: [
      { courseId: "course-video-199k", requiredLessonIds: ["lesson-a"] },
      { courseId: "course-video-gift", requiredLessonIds: ["lesson-a"] },
    ],
  }));
  assert.equal(duplicateLesson.ok, false);
});

test("only exact mapped active paid TVT courses can become ready", () => {
  const result = evaluateMathCoachingVideo199kReadiness({
    mapping,
    courses: [
      ...courses,
      {
        id: "unrelated-paid-course",
        title: "Khóa trả phí khác",
        tenant_key: "thay-vinh-toan",
        access_model: "paid_entitlement",
        status: "active",
      },
    ],
    lessons,
    assets,
  });
  assert.equal(result.ready, true);
  assert.deepEqual(result.courseIds, ["course-video-199k"]);
  assert.deepEqual(result.courses.map((course) => course.id), ["course-video-199k"]);
  assert.equal(result.verifiedLessonCount, 2);
});

test("wrong tenant, access model, inactive course or absent mapped course fails closed", () => {
  for (const patch of [
    { tenant_key: "other-tenant" },
    { access_model: "free_membership" },
    { status: "draft" },
  ]) {
    const result = evaluateMathCoachingVideo199kReadiness({
      mapping,
      courses: [{ ...courses[0], ...patch }],
      lessons,
      assets,
    });
    assert.equal(result.ready, false);
    assert.equal(result.reasonCode, "course_missing_or_inactive");
  }

  const absent = evaluateMathCoachingVideo199kReadiness({ mapping, courses: [], lessons, assets });
  assert.equal(absent.ready, false);
  assert.equal(absent.reasonCode, "course_missing_or_inactive");
});

test("every required lesson must be active and owned by its exact mapped course", () => {
  const missing = evaluateMathCoachingVideo199kReadiness({
    mapping,
    courses,
    lessons: lessons.slice(0, 1),
    assets,
  });
  assert.equal(missing.ready, false);
  assert.equal(missing.reasonCode, "required_lesson_missing_or_inactive");

  const crossCourse = evaluateMathCoachingVideo199kReadiness({
    mapping,
    courses,
    lessons: lessons.map((lesson) => lesson.id === "lesson-b"
      ? { ...lesson, course_id: "unrelated-paid-course" }
      : lesson),
    assets,
  });
  assert.equal(crossCourse.ready, false);
  assert.equal(crossCourse.reasonCode, "required_lesson_missing_or_inactive");
});

test("every required lesson needs a playable canonical source or ready matched asset", () => {
  const noAsset = evaluateMathCoachingVideo199kReadiness({ mapping, courses, lessons, assets: [] });
  assert.equal(noAsset.ready, false);
  assert.equal(noAsset.reasonCode, "required_lesson_asset_unusable");
  assert.equal(noAsset.verifiedLessonCount, 1);

  const processingAsset = evaluateMathCoachingVideo199kReadiness({
    mapping,
    courses,
    lessons,
    assets: assets.map((asset) => ({ ...asset, stream_status: "processing" })),
  });
  assert.equal(processingAsset.ready, false);
  assert.equal(processingAsset.reasonCode, "required_lesson_asset_unusable");

  const arbitraryRemoteLink = evaluateMathCoachingVideo199kReadiness({
    mapping,
    courses,
    lessons: lessons.map((lesson) => lesson.id === "lesson-b"
      ? { ...lesson, src: "https://example.com/watch/something" }
      : lesson),
    assets: [],
  });
  assert.equal(arbitraryRemoteLink.ready, false);
  assert.equal(arbitraryRemoteLink.reasonCode, "required_lesson_asset_unusable");
});

test("idempotent retries accept only the exact mapped courses and the same verified payment evidence", () => {
  const paymentEvidenceId = "00000000-0000-4000-8000-000000000099";
  const exactRow = {
    course_id: "course-video-199k",
    status: "active",
    entitlement_basis: "verified_payment",
    payment_evidence_id: paymentEvidenceId,
  };
  assert.equal(exactExistingPaidOrderEntitlement({
    rows: [exactRow],
    expectedCourseIds: ["course-video-199k"],
    paymentEvidenceId,
  }), true);
  assert.equal(exactExistingPaidOrderEntitlement({
    rows: [exactRow, { ...exactRow, course_id: "unrelated-paid-course" }],
    expectedCourseIds: ["course-video-199k"],
    paymentEvidenceId,
  }), false);
  assert.equal(exactExistingPaidOrderEntitlement({
    rows: [{ ...exactRow, payment_evidence_id: "00000000-0000-4000-8000-000000000100" }],
    expectedCourseIds: ["course-video-199k"],
    paymentEvidenceId,
  }), false);
  assert.equal(exactExistingPaidOrderEntitlement({
    rows: [{ ...exactRow, entitlement_basis: "legacy" }],
    expectedCourseIds: ["course-video-199k"],
    paymentEvidenceId,
  }), false);
});
