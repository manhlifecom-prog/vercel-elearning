import { NextResponse } from "next/server";
import { authorizeWorkshopMaterialRequest } from "@/lib/workshop-materials";

export async function workshopMaterialMutation(
  request: Request,
  action: (body: Record<string, unknown>) => Promise<unknown>,
) {
  if (!authorizeWorkshopMaterialRequest(request)) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => ({})) as Record<string, unknown>;
  try {
    const access = await action(body);
    return NextResponse.json({ ok: true, access }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Không xử lý được link tài liệu.";
    const conflict = /Revision|idempotencyKey/i.test(message);
    return NextResponse.json({ ok: false, error: message }, { status: conflict ? 409 : 400, headers: { "Cache-Control": "no-store" } });
  }
}
