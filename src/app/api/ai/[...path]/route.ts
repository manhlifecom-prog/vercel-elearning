import { getMembershipAccess } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const CRM_AI_ORIGIN = process.env.CRM_API_ORIGIN || "https://crm.thayvinhtoan.vn";
const ALLOWED_AI_PATHS = [
  /^bootstrap$/,
  /^teaching-agents$/,
  /^practice-events$/,
  /^teaching-agents\/[0-9a-f-]{36}\/(?:documents|usage)$/i,
  /^practice-documents\/[0-9a-f-]{36}$/i,
  /^conversations$/,
  /^conversations\/[0-9a-f-]{36}$/i,
  /^messages$/,
  /^consent$/,
] as const;

type RouteContext = { params: Promise<{ path: string[] }> };

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";
export const maxDuration = 120;

export async function GET(request: Request, context: RouteContext) {
  return forwardAiRequest(request, context);
}

export async function POST(request: Request, context: RouteContext) {
  return forwardAiRequest(request, context);
}

export async function DELETE(request: Request, context: RouteContext) {
  return forwardAiRequest(request, context);
}

export async function PATCH(request: Request, context: RouteContext) {
  return forwardAiRequest(request, context);
}

async function forwardAiRequest(request: Request, context: RouteContext) {
  const path = (await context.params).path.join("/");
  if (!ALLOWED_AI_PATHS.some((pattern) => pattern.test(path))) {
    return Response.json({ error: "Đường dẫn AI không hợp lệ.", code: "ai_path_not_allowed" }, { status: 404 });
  }

  const access = await getMembershipAccess();
  if (!access.user) {
    return Response.json({ error: "Vui lòng đăng nhập lại để dùng Thầy Vinh AI.", code: "session_refresh_required" }, { status: 401 });
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.getSession();
  const accessToken = data.session?.access_token || "";
  if (error || !accessToken) {
    return Response.json(
      { error: "Vui lòng đăng nhập lại để dùng Thầy Vinh AI.", code: "session_refresh_required" },
      { status: 401 },
    );
  }

  const upstreamHeaders = new Headers({
    Accept: request.headers.get("accept") || "application/json",
    Authorization: `Bearer ${accessToken}`,
  });
  const contentType = request.headers.get("content-type");
  const idempotencyKey = request.headers.get("idempotency-key");
  if (contentType) upstreamHeaders.set("Content-Type", contentType);
  if (idempotencyKey) upstreamHeaders.set("Idempotency-Key", idempotencyKey);

  const method = request.method.toUpperCase();
  const body = method === "GET" || method === "HEAD" ? undefined : await request.arrayBuffer();
  const upstream = await fetch(new URL(`/api/ai/${path}${new URL(request.url).search}`, CRM_AI_ORIGIN), {
    method,
    headers: upstreamHeaders,
    body,
    cache: "no-store",
  });

  const responseHeaders = new Headers();
  for (const name of ["content-type", "cache-control", "x-accel-buffering"]) {
    const value = upstream.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }
  const isStream = upstream.headers.get("content-type")?.includes("text/event-stream");
  responseHeaders.set("Cache-Control", isStream ? "no-store, no-transform" : "no-store");
  return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
}
