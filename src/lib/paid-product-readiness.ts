import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  evaluateMathCoachingVideo199kReadiness,
  MATH_COACHING_VIDEO_199K_MAP_ENV,
  MATH_COACHING_VIDEO_199K_PRODUCT,
  parseMathCoachingVideo199kMapping,
  unresolvedMathCoachingVideo199kReadiness,
  type MathCoachingVideo199kReadiness,
  type PaidCourseReadinessRow,
  type PaidLessonReadinessRow,
  type PaidVideoAssetReadinessRow,
} from "./paid-product-contract";

export async function resolveMathCoachingVideo199kReadiness(
  client: SupabaseClient,
  rawMapping = process.env[MATH_COACHING_VIDEO_199K_MAP_ENV],
): Promise<MathCoachingVideo199kReadiness> {
  const parsed = parseMathCoachingVideo199kMapping(rawMapping);
  if (!parsed.ok) return unresolvedMathCoachingVideo199kReadiness(parsed);

  const courseIds = parsed.mapping.courses.map((course) => course.courseId);
  const lessonIds = parsed.mapping.courses.flatMap((course) => course.requiredLessonIds);

  try {
    const [courseResult, lessonResult, assetResult] = await Promise.all([
      client
        .from("elearning_courses")
        .select("id,title,tenant_key,access_model,status")
        .eq("tenant_key", "thay-vinh-toan")
        .eq("access_model", "paid_entitlement")
        .eq("status", "active")
        .in("id", courseIds),
      client
        .from("elearning_lessons")
        .select("id,course_id,status,src,embed_url,video_asset_id")
        .eq("status", "active")
        .in("course_id", courseIds)
        .in("id", lessonIds),
      client
        .from("elearning_video_assets")
        .select("id,course_id,lesson_id,stream_status,stream_playback_url")
        .in("course_id", courseIds),
    ]);

    if (courseResult.error) throw courseResult.error;
    if (lessonResult.error) throw lessonResult.error;
    if (assetResult.error) throw assetResult.error;

    return evaluateMathCoachingVideo199kReadiness({
      mapping: parsed.mapping,
      courses: (courseResult.data || []) as PaidCourseReadinessRow[],
      lessons: (lessonResult.data || []) as PaidLessonReadinessRow[],
      assets: (assetResult.data || []) as PaidVideoAssetReadinessRow[],
    });
  } catch {
    return {
      ready: false,
      product: MATH_COACHING_VIDEO_199K_PRODUCT,
      mappingVersion: parsed.mapping.version,
      courseIds,
      courses: [],
      requiredLessonCount: lessonIds.length,
      verifiedLessonCount: 0,
      reasonCode: "data_source_error",
      message: "Không xác minh được mapping/asset Khóa Video Toán 199K từ kho học canonical; chưa cấp quyền.",
    };
  }
}
