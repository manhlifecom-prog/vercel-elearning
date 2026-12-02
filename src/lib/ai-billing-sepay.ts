export function parseAiBillingTransaction(payload: unknown) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload))
    throw new Error("invalid payload");
  const p = payload as Record<string, unknown>;
  const codes = [
    ...new Set(
      [p.code, p.content, p.description]
        .filter(Boolean)
        .map(String)
        .join(" ")
        .toUpperCase()
        .match(/\bTVTAI[A-Z0-9]{12}\b/g) || [],
    ),
  ];
  if (!codes.length) return null;
  if (codes.length !== 1) throw new Error("ambiguous payment codes");
  if (
    !["mb", "mbbank"].includes(String(p.gateway || "").toLowerCase()) ||
    p.transferType !== "in"
  )
    return null;
  const amount = Number(p.transferAmount),
    id = String(p.id || "");
  if (
    !Number.isSafeInteger(amount) ||
    amount < 1 ||
    amount > 100000000 ||
    !/^[1-9]\d{0,19}$/.test(id)
  )
    throw new Error("invalid transaction");
  const time = String(p.transactionDate || "").trim();
  const occurredAt = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}$/.test(time)
    ? time.replace(" ", "T") + "+07:00"
    : time;
  if (!Number.isFinite(Date.parse(occurredAt)))
    throw new Error("invalid transaction date");
  return {
    p_external_id: id,
    p_code: codes[0],
    p_amount: amount,
    p_account: String(p.accountNumber || ""),
    p_direction: "in",
    p_occurred_at: new Date(occurredAt).toISOString(),
  };
}
