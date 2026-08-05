import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { resolveMathCoachingVideo199kReadiness } from "@/lib/paid-product-readiness";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

function authorized(request: Request) {
  const expected = String(process.env.CRM_ELEARNING_SHARED_SECRET || "").trim();
  const header = request.headers.get("authorization") || "";
  const actual = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!expected || !actual) return false;
  const expectedBuffer = Buffer.from(expected);
  const actualBuffer = Buffer.from(actual);
  return expectedBuffer.length === actualBuffer.length && timingSafeEqual(expectedBuffer, actualBuffer);
}

export async function GET(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, {
      status: 401,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const client = createAdminSupabaseClient();
  if (!client) {
    return NextResponse.json({
      ready: false,
      product: "math_coaching_video_199k",
      reasonCode: "data_source_error",
      message: "Kho học canonical chưa được cấu hình; chưa cấp quyền.",
    }, {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const readiness = await resolveMathCoachingVideo199kReadiness(client);
  return NextResponse.json({
    ...readiness,
    checkedAt: new Date().toISOString(),
  }, {
    status: readiness.ready ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
