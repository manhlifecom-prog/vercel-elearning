import { parseAiBillingTransaction } from "@/lib/ai-billing-sepay";
import { timingSafeEqual } from "node:crypto";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
export const preferredRegion = "sin1";
export async function POST(request: Request) {
  const secret = process.env.TVT_AI_BILLING_SEPAY_SECRET?.trim();
  if (!secret)
    return Response.json(
      { success: false, error: "Webhook authentication is not configured" },
      { status: 503 },
    );
  const authorization = request.headers.get("authorization") || "";
  const received = authorization.replace(/^(?:Apikey|Bearer)\s+/i, "").trim();
  const a = Buffer.from(received),
    b = Buffer.from(secret);
  if (a.length !== b.length || !timingSafeEqual(a, b))
    return Response.json(
      { success: false, error: "Unauthorized" },
      { status: 401 },
    );
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw) > 32768)
      return Response.json(
        { success: false, error: "Payload too large" },
        { status: 413 },
      );
    const transaction = parseAiBillingTransaction(JSON.parse(raw));
    if (!transaction)
      return Response.json({ success: true, ignored: true }, { status: 201 });
    const db = createAdminSupabaseClient();
    if (!db) throw new Error("database unavailable");
    const { data, error } = await db.rpc(
      "ai_billing_settle_payment",
      transaction,
    );
    if (error) {
      console.error("AI billing reconciliation failed", { code: error.code });
      return Response.json(
        { success: false, error: "Reconciliation unavailable" },
        { status: 503 },
      );
    }
    return Response.json({ success: true, result: data }, { status: 201 });
  } catch {
    return Response.json(
      { success: false, error: "Invalid transaction payload" },
      { status: 400 },
    );
  }
}
export async function GET() {
  return Response.json({
    success: true,
    method: "POST",
    purpose: "Thay Vinh AI prepaid billing",
  });
}
