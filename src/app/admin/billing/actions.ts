"use server";
import { randomUUID } from "node:crypto";
import { getCurrentUser, requireAdmin } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { parseVcbUsdQuote, VCB_RATE_SOURCE } from "@/lib/ai-billing-quote";
import { DEFAULT_TUTOR_AGENT_ID } from "@/lib/default-tutor";
async function billingAdmin() {
  const user = await getCurrentUser();
  if (!user) throw new Error("Vui lòng đăng nhập lại.");
  requireAdmin(user);
  const db = createAdminSupabaseClient();
  if (!db) throw new Error("Chưa kết nối được ngân sách AI.");
  return { user, db };
}
function check(error: { message: string } | null) {
  if (error) {
    console.error("AI billing data unavailable");
    throw new Error("Chưa tải được dữ liệu thanh toán. Vui lòng thử lại.");
  }
}
async function usdQuote() {
  const response = await fetch(VCB_RATE_SOURCE, {
    next: { revalidate: 3600 },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("Chưa lấy được tỷ giá ngân hàng.");
  return parseVcbUsdQuote(await response.text());
}
export async function loadAiBilling() {
  const { db } = await billingAdmin();
  const [settings, wallet, totals, payments, agents, exchangeQuote, estimates] = await Promise.all([
    db
      .from("ai_billing_settings")
      .select(
        "enabled,bank_code,account_number,account_name,annual_fee_vnd,hosting_expires_at,created_at",
      )
      .eq("singleton", true)
      .single(),
    db
      .from("ai_billing_wallet")
      .select("balance_nano_usd,reserved_nano_usd")
      .eq("singleton", true)
      .single(),
    db.rpc("ai_billing_teacher_totals"),
    db
      .from("ai_billing_payments")
      .select(
        "id,payment_code,purpose,amount_vnd,credit_nano_usd,status,created_at,paid_at,expires_at,fx_vnd_per_usd,fx_source,fx_at",
      )
      .order("created_at", { ascending: false })
      .limit(50),
    db.from("ai_teaching_agents").select("id,name"),
    usdQuote().catch(() => null),
    db.from("ai_billing_usage").select("cost_nano_usd").contains("pricing_snapshot", { accuracy: "estimated" }),
  ]);
  for (const r of [settings, wallet, totals, payments, agents, estimates]) check(r.error);
  const names = new Map<string, string>(
    (agents.data || []).map((a) => [a.id, a.name]),
  );
  const teachers: Array<{
    id: string;
    name: string;
    input_tokens: number;
    output_tokens: number;
    total_tokens: number;
    cost_nano_usd: number;
    charged_nano_usd: number;
  }> = (totals.data || []).map((row: Record<string, unknown>) => ({
    id: String(row.agent_id || DEFAULT_TUTOR_AGENT_ID),
    name:
      names.get(String(row.agent_id || DEFAULT_TUTOR_AGENT_ID)) ||
      "Thầy Vinh AI",
    input_tokens: Number(row.input_tokens),
    output_tokens: Number(row.output_tokens),
    total_tokens: Number(row.total_tokens),
    cost_nano_usd: Number(row.cost_nano_usd),
    charged_nano_usd: Number(row.charged_nano_usd),
  }));
  return {
    settings: settings.data!,
    wallet: wallet.data!,
    payments: payments.data || [],
    teachers,
    exchangeQuote,
    historicalEstimate: {
      requests: estimates.data?.length || 0,
      costNanoUsd: (estimates.data || []).reduce((sum, row) => sum + Number(row.cost_nano_usd), 0),
    },
    loadedAt: Date.now(),
  };
}
export async function createAiPayment(form: FormData) {
  const { db, user } = await billingAdmin();
  const purpose = String(form.get("purpose"));
  if (!["ai_topup", "annual_hosting"].includes(purpose))
    throw new Error("Mục đích thanh toán không hợp lệ.");
  const amount =
    purpose === "annual_hosting" ? 1000000 : Number(form.get("amount"));
  if (!Number.isSafeInteger(amount) || amount < 1000000 || amount > 100000000)
    throw new Error("Mỗi lần nạp tối thiểu 1.000.000đ, tối đa 100.000.000đ.");
  const quote = purpose === "ai_topup" ? await usdQuote() : null;
  const code =
    "TVTAI" + randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();
  const credit = quote ? Math.floor((amount / quote.rate) * 1e9) : 0;
  const { data, error } = await db
    .from("ai_billing_payments")
    .insert({
      payment_code: code,
      purpose,
      amount_vnd: amount,
      credit_nano_usd: credit,
      fx_vnd_per_usd: quote?.rate || null,
      fx_source: quote?.source || null,
      fx_at: quote?.asOf || null,
      requested_by: user.id,
    })
    .select(
      "id,payment_code,purpose,amount_vnd,credit_nano_usd,status,expires_at,fx_vnd_per_usd,fx_at",
    )
    .single();
  check(error);
  return data!;
}
export async function readAiPayment(id: string) {
  const { db } = await billingAdmin();
  if (!/^[0-9a-f-]{36}$/i.test(id))
    throw new Error("Mã thanh toán không hợp lệ.");
  const { data, error } = await db
    .from("ai_billing_payments")
    .select("status,paid_at")
    .eq("id", id)
    .single();
  check(error);
  return data!;
}
