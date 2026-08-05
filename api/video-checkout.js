const CRM_QUOTE_URL = "https://crm.thayvinhtoan.vn/api/integrations/public/math-coaching-quote";
const CRM_LEAD_URL = "https://crm.thayvinhtoan.vn/api/integrations/public/math-coaching-leads";

function headerValue(request, name) {
  const headers = request?.headers;
  if (headers && typeof headers.get === "function") return String(headers.get(name) || "");
  return String(headers?.[name] || headers?.[name.toLowerCase()] || "");
}

function canonicalVideoQuote(quote) {
  return Boolean(
    quote
    && quote.total === 199000
    && quote.videoTotal === 199000
    && quote.voucherText === "Gói Toán Video 199.000đ"
    && quote.allVouchersClaimed === true
    && /^math_coaching_quote_v\d+_/.test(String(quote.calculationVersion || ""))
  );
}

function canonicalProductReadiness(readiness) {
  return Boolean(
    readiness
    && readiness.product === "math_coaching_video_199k"
    && readiness.ready === true
    && readiness.assetReady === true
    && readiness.entitlementMapped === true
    && Number.isInteger(readiness.activeLessonCount)
    && readiness.activeLessonCount > 0
    && Array.isArray(readiness.courseIds)
    && readiness.courseIds.length > 0
    && readiness.courseIds.every((value) => /^[a-zA-Z0-9_-]{3,120}$/.test(String(value || "")))
    && /^[a-zA-Z0-9_.:-]{3,120}$/.test(String(readiness.mappingVersion || ""))
    && Number.isFinite(Date.parse(String(readiness.verifiedAt || "")))
  );
}

module.exports = async function handler(request, response) {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("X-Content-Type-Options", "nosniff");
  if (request.method !== "POST") return response.status(405).json({ error: "Method not allowed" });
  if (String(process.env.VIDEO_199K_ASSETS_READY || "") !== "1") return response.status(503).json({ error: "Kho video chưa sẵn sàng" });
  const body = request.body && typeof request.body === "object" ? request.body : {};
  const phone = String(body.phone || "").replace(/\D/g, "");
  const email = String(body.email || "").trim().toLowerCase();
  const parentName = String(body.parent_name || "").trim().slice(0, 120);
  const checkoutSessionId = String(body.checkout_session_id || "").trim();
  const orderCode = String(body.order_code || "").trim().toUpperCase();
  if (!/^0[35789]\d{8}$/.test(phone) || !/^\S+@\S+\.\S+$/.test(email) || parentName.length < 2) return response.status(400).json({ error: "Thông tin phụ huynh chưa hợp lệ" });
  if (!/^[A-Za-z0-9_-]{12,120}$/.test(checkoutSessionId) || !/^MC\d{6}-[A-Z0-9]{3,12}$/.test(orderCode)) return response.status(400).json({ error: "Mã checkout chưa hợp lệ" });
  if (headerValue(request, "idempotency-key").trim() !== checkoutSessionId) return response.status(400).json({ error: "Mã chống tạo trùng không hợp lệ" });

  const quoteResponse = await fetch(CRM_QUOTE_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      source: "landingpage_math_coaching",
      checkout_mode: "video_199k",
      purchase_type: "video_199k",
      course_plan: "short",
      student_count: 1,
    }),
  });
  const quotePayload = await quoteResponse.json().catch(() => ({}));
  if (!quoteResponse.ok || !canonicalVideoQuote(quotePayload.quote) || !canonicalProductReadiness(quotePayload.productReadiness)) {
    return response.status(503).json({ error: "Kho bài học 199K và quyền học chưa sẵn sàng để nhận thanh toán" });
  }

  const upstream = await fetch(CRM_LEAD_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Idempotency-Key": checkoutSessionId },
    body: JSON.stringify({
      source: "landingpage_math_coaching",
      source_key: "bimat_math_video_199k",
      form_name: "Bí Mật - Khóa Video Toán 199K",
      parent_name: parentName,
      parent_phone: phone,
      phone,
      parent_email: email,
      email,
      checkout_session_id: checkoutSessionId,
      order_code: orderCode,
      checkout_mode: "video_199k",
      purchase_type: "video_199k",
      course_plan: "short",
      trial_opt_in: false,
      students: [],
      video_addon: true,
      video_offer_decision: "accepted",
      amount_need_pay: 199000,
    }),
  });
  const payload = await upstream.json().catch(() => ({}));
  if (!upstream.ok) return response.status(upstream.status).json({ error: String(payload.error || "CRM chưa tạo được đơn video") });
  const checkout = payload.checkout || payload.lead || {};
  if (!canonicalVideoQuote(payload.quote) || checkout.checkout_session_id !== checkoutSessionId || checkout.order_code !== orderCode) return response.status(502).json({ error: "Đơn video không vượt qua kiểm tra server" });
  const bankCode = String(process.env.VIDEO_PAYMENT_BANK_CODE || "");
  const bankName = String(process.env.VIDEO_PAYMENT_BANK_NAME || "");
  const accountNumber = String(process.env.VIDEO_PAYMENT_ACCOUNT || "");
  const accountName = String(process.env.VIDEO_PAYMENT_ACCOUNT_NAME || "");
  if (!bankCode || !bankName || !accountNumber || !accountName) return response.status(503).json({ error: "Kênh thanh toán chưa sẵn sàng" });
  const qrUrl = `https://img.vietqr.io/image/${encodeURIComponent(bankCode)}-${encodeURIComponent(accountNumber)}-compact2.png?accountName=${encodeURIComponent(accountName)}&amount=199000&addInfo=${encodeURIComponent(orderCode)}`;
  response.status(201).json({ ok: true, product: "math_coaching_video_199k", checkoutMode: "video_199k", purchaseType: "video_199k", amount: 199000, checkoutSessionId, orderCode, payment: { bankName, accountNumber, accountName, qrUrl } });
};
