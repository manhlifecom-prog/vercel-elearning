import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { listMemberAccounts, manageMemberAccount, provisionMemberAccess } from "@/lib/members";
import type { MemberProvisionInput } from "@/lib/types";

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
  if (!authorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const search = new URL(request.url).searchParams;
  try {
    const members = await listMemberAccounts({
      email: search.get("email") || "",
      crmStudentId: search.get("crmStudentId") || "",
      query: search.get("query") || "",
      limit: Number(search.get("limit") || 100),
    });
    return NextResponse.json({ ok: true, members }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Không tải được tài khoản." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!authorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const action = String(body.action || "activate");
  const actorSource = body.activationSource === "crm_auto" ? "crm_auto" : "crm_manual";
  const actor = { source: actorSource as "crm_auto" | "crm_manual", id: String(body.actorId || "crm") };

  try {
    if (action === "activate") {
      const input: MemberProvisionInput = {
        email: String(body.email || ""),
        name: String(body.name || body.email || ""),
        currentGrade: body.currentGrade == null || body.currentGrade === ""
          ? null
          : Number(body.currentGrade),
        grades: Array.isArray(body.grades) ? body.grades.map(Number) : undefined,
        entitlementScope: body.entitlementScope === "paid_membership" ? "paid_membership" : "grade",
        entitlementProduct: body.entitlementProduct === "webinar_vip_199k"
          ? "webinar_vip_199k"
          : "math_coaching_video_199k",
        durationDays: Number(body.durationDays || 365),
        accessStartsAt: body.accessStartsAt ? String(body.accessStartsAt) : undefined,
        password: body.password ? String(body.password) : undefined,
        issuePassword: Boolean(body.issuePassword),
        crmStudentId: body.crmStudentId ? String(body.crmStudentId) : undefined,
        crmOrderId: body.crmOrderId ? String(body.crmOrderId) : undefined,
        phone: body.phone ? String(body.phone) : undefined,
        activationSource: actorSource,
        verifiedPayment: Boolean(body.verifiedPayment),
        paymentEvidenceId: body.paymentEvidenceId ? String(body.paymentEvidenceId) : undefined,
        extendExisting: Boolean(body.extendExisting),
        note: body.note ? String(body.note) : undefined,
      };
      const result = await provisionMemberAccess(input, actor);
      return NextResponse.json(result);
    }

    if (["reset_password", "suspend", "resume", "renew", "update_access"].includes(action)) {
      const result = await manageMemberAccount({
        email: String(body.email || ""),
        action: action === "resume" ? "activate" : action as "reset_password" | "suspend" | "renew" | "update_access",
        password: body.password ? String(body.password) : undefined,
        durationDays: Number(body.durationDays || 365),
        currentGrade: Number(body.currentGrade || 0),
        grades: Array.isArray(body.grades) ? body.grades.map(Number) : undefined,
        accessStartsAt: body.accessStartsAt ? String(body.accessStartsAt) : undefined,
      }, actor);
      return NextResponse.json(result);
    }

    return NextResponse.json({ error: "Thao tác tài khoản không hợp lệ." }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Không cập nhật được tài khoản." }, { status: 400 });
  }
}
