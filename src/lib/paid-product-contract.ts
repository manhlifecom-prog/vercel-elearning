import { getVideoProviderInfo } from "./video";

export const MATH_COACHING_VIDEO_199K_PRODUCT = "math_coaching_video_199k" as const;
export const MATH_COACHING_VIDEO_199K_MAP_ENV = "TVT_MATH_COACHING_VIDEO_199K_ENTITLEMENT_MAP" as const;

export type MathCoachingVideo199kCourseMapping = {
  courseId: string;
  requiredLessonIds: string[];
};

export type MathCoachingVideo199kMapping = {
  product: typeof MATH_COACHING_VIDEO_199K_PRODUCT;
  version: string;
  courses: MathCoachingVideo199kCourseMapping[];
};

export type PaidCourseReadinessRow = {
  id: string;
  title: string;
  tenant_key: string;
  access_model: string;
  status: string;
};

export type PaidLessonReadinessRow = {
  id: string;
  course_id: string;
  status: string;
  src: string | null;
  embed_url: string | null;
  video_asset_id: string | null;
};

export type PaidVideoAssetReadinessRow = {
  id: string;
  course_id: string;
  lesson_id: string | null;
  stream_status: string;
  stream_playback_url: string | null;
};

export type ExistingPaidOrderEntitlementRow = {
  course_id: string | null;
  status: string | null;
  entitlement_basis: string | null;
  payment_evidence_id: string | null;
};

export type MathCoachingVideo199kReadiness = {
  ready: boolean;
  product: typeof MATH_COACHING_VIDEO_199K_PRODUCT;
  mappingVersion: string;
  courseIds: string[];
  courses: Array<{ id: string; title: string }>;
  requiredLessonCount: number;
  verifiedLessonCount: number;
  reasonCode:
    | "ready"
    | "mapping_unconfigured"
    | "mapping_invalid"
    | "course_missing_or_inactive"
    | "required_lesson_missing_or_inactive"
    | "required_lesson_asset_unusable"
    | "data_source_error";
  message: string;
};

type MappingParseResult =
  | { ok: true; mapping: MathCoachingVideo199kMapping }
  | { ok: false; reasonCode: "mapping_unconfigured" | "mapping_invalid"; message: string };

function normalizedId(value: unknown) {
  return String(value || "").trim();
}

function uniqueNonEmpty(values: unknown[]) {
  const normalized = values.map(normalizedId).filter(Boolean);
  return normalized.length === values.length && new Set(normalized).size === normalized.length
    ? normalized
    : null;
}

export function parseMathCoachingVideo199kMapping(raw: string | undefined): MappingParseResult {
  if (!String(raw || "").trim()) {
    return {
      ok: false,
      reasonCode: "mapping_unconfigured",
      message: "Chưa có mapping canonical cho Khóa Video Toán 199K; chưa cấp quyền.",
    };
  }

  let value: unknown;
  try {
    value = JSON.parse(String(raw));
  } catch {
    return {
      ok: false,
      reasonCode: "mapping_invalid",
      message: "Mapping Khóa Video Toán 199K không hợp lệ; chưa cấp quyền.",
    };
  }

  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {
      ok: false,
      reasonCode: "mapping_invalid",
      message: "Mapping Khóa Video Toán 199K không hợp lệ; chưa cấp quyền.",
    };
  }

  const candidate = value as Record<string, unknown>;
  const product = normalizedId(candidate.product);
  const version = normalizedId(candidate.version);
  const rawCourses = candidate.courses;
  if (product !== MATH_COACHING_VIDEO_199K_PRODUCT || !version || !Array.isArray(rawCourses) || !rawCourses.length) {
    return {
      ok: false,
      reasonCode: "mapping_invalid",
      message: "Mapping Khóa Video Toán 199K không hợp lệ; chưa cấp quyền.",
    };
  }

  const courses: MathCoachingVideo199kCourseMapping[] = [];
  for (const rawCourse of rawCourses) {
    if (!rawCourse || typeof rawCourse !== "object" || Array.isArray(rawCourse)) {
      return {
        ok: false,
        reasonCode: "mapping_invalid",
        message: "Mapping Khóa Video Toán 199K không hợp lệ; chưa cấp quyền.",
      };
    }
    const course = rawCourse as Record<string, unknown>;
    const courseId = normalizedId(course.courseId);
    const requiredLessonIds = Array.isArray(course.requiredLessonIds)
      ? uniqueNonEmpty(course.requiredLessonIds)
      : null;
    if (!courseId || !requiredLessonIds?.length) {
      return {
        ok: false,
        reasonCode: "mapping_invalid",
        message: "Mỗi khóa trong mapping 199K phải có ID và danh sách lesson bắt buộc duy nhất.",
      };
    }
    courses.push({ courseId, requiredLessonIds });
  }

  if (new Set(courses.map((course) => course.courseId)).size !== courses.length) {
    return {
      ok: false,
      reasonCode: "mapping_invalid",
      message: "Mapping Khóa Video Toán 199K có course trùng; chưa cấp quyền.",
    };
  }

  const allLessonIds = courses.flatMap((course) => course.requiredLessonIds);
  if (new Set(allLessonIds).size !== allLessonIds.length) {
    return {
      ok: false,
      reasonCode: "mapping_invalid",
      message: "Mapping Khóa Video Toán 199K gán một lesson cho nhiều course; chưa cấp quyền.",
    };
  }

  return {
    ok: true,
    mapping: {
      product: MATH_COACHING_VIDEO_199K_PRODUCT,
      version,
      courses,
    },
  };
}

export function exactExistingPaidOrderEntitlement(input: {
  rows: ExistingPaidOrderEntitlementRow[];
  expectedCourseIds: string[];
  paymentEvidenceId: string;
}) {
  const expectedCourseIds = input.expectedCourseIds.map(normalizedId).filter(Boolean);
  const actualCourseIds = input.rows.map((row) => normalizedId(row.course_id));
  const exactCourseSet = expectedCourseIds.length > 0
    && actualCourseIds.length === expectedCourseIds.length
    && new Set(actualCourseIds).size === expectedCourseIds.length
    && new Set(expectedCourseIds).size === expectedCourseIds.length
    && expectedCourseIds.every((courseId) => actualCourseIds.includes(courseId));
  const exactEvidence = input.rows.length > 0 && input.rows.every((row) =>
    normalizedId(row.status) === "active"
    && normalizedId(row.entitlement_basis) === "verified_payment"
    && normalizedId(row.payment_evidence_id) === normalizedId(input.paymentEvidenceId));
  return exactCourseSet && exactEvidence;
}

function playableVideoUrl(value: unknown) {
  const url = normalizedId(value);
  if (!url) return false;
  const provider = getVideoProviderInfo(url);
  return provider.canEmbed && provider.provider !== "external" && provider.provider !== "empty";
}

function notReady(
  mapping: MathCoachingVideo199kMapping,
  reasonCode: Exclude<MathCoachingVideo199kReadiness["reasonCode"], "ready" | "mapping_unconfigured" | "mapping_invalid" | "data_source_error">,
  message: string,
  courses: Array<{ id: string; title: string }> = [],
  verifiedLessonCount = 0,
): MathCoachingVideo199kReadiness {
  return {
    ready: false,
    product: MATH_COACHING_VIDEO_199K_PRODUCT,
    mappingVersion: mapping.version,
    courseIds: mapping.courses.map((course) => course.courseId),
    courses,
    requiredLessonCount: mapping.courses.reduce((total, course) => total + course.requiredLessonIds.length, 0),
    verifiedLessonCount,
    reasonCode,
    message,
  };
}

export function evaluateMathCoachingVideo199kReadiness(input: {
  mapping: MathCoachingVideo199kMapping;
  courses: PaidCourseReadinessRow[];
  lessons: PaidLessonReadinessRow[];
  assets: PaidVideoAssetReadinessRow[];
}): MathCoachingVideo199kReadiness {
  const { mapping } = input;
  const expectedCourseIds = new Set(mapping.courses.map((course) => course.courseId));
  const validCourses = input.courses.filter((course) =>
    expectedCourseIds.has(normalizedId(course.id))
    && normalizedId(course.tenant_key) === "thay-vinh-toan"
    && normalizedId(course.access_model) === "paid_entitlement"
    && normalizedId(course.status) === "active");
  const courseById = new Map(validCourses.map((course) => [normalizedId(course.id), course]));
  const publicCourses = mapping.courses
    .map((course) => courseById.get(course.courseId))
    .filter((course): course is PaidCourseReadinessRow => Boolean(course))
    .map((course) => ({ id: normalizedId(course.id), title: normalizedId(course.title) || normalizedId(course.id) }));

  if (courseById.size !== mapping.courses.length) {
    return notReady(
      mapping,
      "course_missing_or_inactive",
      "Khóa Video Toán 199K chưa có đủ course canonical active đúng tenant; chưa cấp quyền.",
      publicCourses,
    );
  }

  const lessonById = new Map(input.lessons.map((lesson) => [normalizedId(lesson.id), lesson]));
  for (const course of mapping.courses) {
    for (const lessonId of course.requiredLessonIds) {
      const lesson = lessonById.get(lessonId);
      if (!lesson || normalizedId(lesson.course_id) !== course.courseId || normalizedId(lesson.status) !== "active") {
        return notReady(
          mapping,
          "required_lesson_missing_or_inactive",
          "Khóa Video Toán 199K chưa có đủ lesson canonical active đúng course; chưa cấp quyền.",
          publicCourses,
        );
      }
    }
  }

  const assetById = new Map(input.assets.map((asset) => [normalizedId(asset.id), asset]));
  const assetsByLesson = new Map<string, PaidVideoAssetReadinessRow[]>();
  for (const asset of input.assets) {
    const lessonId = normalizedId(asset.lesson_id);
    if (!lessonId) continue;
    const lessonAssets = assetsByLesson.get(lessonId) || [];
    lessonAssets.push(asset);
    assetsByLesson.set(lessonId, lessonAssets);
  }

  let verifiedLessonCount = 0;
  for (const course of mapping.courses) {
    for (const lessonId of course.requiredLessonIds) {
      const lesson = lessonById.get(lessonId)!;
      const candidateAssets = [
        ...(normalizedId(lesson.video_asset_id) ? [assetById.get(normalizedId(lesson.video_asset_id))] : []),
        ...(assetsByLesson.get(lessonId) || []),
      ].filter((asset): asset is PaidVideoAssetReadinessRow => Boolean(asset));
      const hasReadyManagedAsset = candidateAssets.some((asset) =>
        normalizedId(asset.course_id) === course.courseId
        && (!normalizedId(asset.lesson_id) || normalizedId(asset.lesson_id) === lessonId)
        && normalizedId(asset.stream_status) === "ready"
        && playableVideoUrl(asset.stream_playback_url));
      const hasPlayableLessonSource = playableVideoUrl(lesson.src) || playableVideoUrl(lesson.embed_url);
      if (!hasReadyManagedAsset && !hasPlayableLessonSource) {
        return notReady(
          mapping,
          "required_lesson_asset_unusable",
          "Khóa Video Toán 199K có lesson chưa gắn asset video phát được; chưa cấp quyền.",
          publicCourses,
          verifiedLessonCount,
        );
      }
      verifiedLessonCount += 1;
    }
  }

  return {
    ready: true,
    product: MATH_COACHING_VIDEO_199K_PRODUCT,
    mappingVersion: mapping.version,
    courseIds: mapping.courses.map((course) => course.courseId),
    courses: publicCourses,
    requiredLessonCount: verifiedLessonCount,
    verifiedLessonCount,
    reasonCode: "ready",
    message: "Khóa Video Toán 199K đã có mapping exact và đủ asset lesson bắt buộc.",
  };
}

export function unresolvedMathCoachingVideo199kReadiness(
  result: Exclude<MappingParseResult, { ok: true }>,
): MathCoachingVideo199kReadiness {
  return {
    ready: false,
    product: MATH_COACHING_VIDEO_199K_PRODUCT,
    mappingVersion: "",
    courseIds: [],
    courses: [],
    requiredLessonCount: 0,
    verifiedLessonCount: 0,
    reasonCode: result.reasonCode,
    message: result.message,
  };
}
