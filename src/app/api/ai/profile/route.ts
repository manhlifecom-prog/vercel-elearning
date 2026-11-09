import { getMembershipAccess } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { TVT_MEMBERSHIP_TENANT } from "@/lib/membership";
export async function PATCH(request: Request) {
  const access = await getMembershipAccess();
  if (!access.user) return Response.json({ error: "Vui lòng đăng nhập lại." }, { status: 401 });
  const origin = request.headers.get("origin");
  if (!origin || ![new URL(request.url).origin, "https://thayvinhtoan.vn"].includes(origin)) return Response.json({ error: "Nguồn yêu cầu không hợp lệ." }, { status: 403 });
  const body = await request.json().catch(() => null);
  const currentGrade = body?.currentGrade;
  if (!Number.isInteger(currentGrade) || currentGrade < 1 || currentGrade > 12) return Response.json({ error: "Con hãy chọn lớp từ 1 đến 12." }, { status: 400 });
  const mathLevel = body?.mathLevel;
  if (mathLevel !== undefined && ![null, "foundation", "average", "good", "advanced"].includes(mathLevel)) return Response.json({ error: "Học lực không hợp lệ." }, { status: 400 });
  const client = createAdminSupabaseClient();
  if (!client) return Response.json({ error: "Chưa kết nối được hồ sơ." }, { status: 503 });
  const { data, error } = await client.from("elearning_profiles").update({ current_grade: currentGrade, ...(mathLevel !== undefined ? { math_level: mathLevel } : {}), updated_at: new Date().toISOString() }).eq("id", access.user.id).eq("tenant_key", TVT_MEMBERSHIP_TENANT).eq("status", "active").select("current_grade,math_level").single();
  if (error || !data) return Response.json({ error: "Chưa lưu được khối lớp." }, { status: 500 });
  return Response.json({ currentGrade: data.current_grade, mathLevel: data.math_level }, { headers: { "Cache-Control": "no-store" } });
}
