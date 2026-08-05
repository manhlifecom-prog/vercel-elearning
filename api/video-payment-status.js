module.exports = async function handler(request, response) {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("X-Content-Type-Options", "nosniff");
  const sessionId = String(request.query?.checkout_session_id || "").trim();
  const orderCode = String(request.query?.order_code || "").trim().toUpperCase();
  if (!/^[A-Za-z0-9_-]{12,120}$/.test(sessionId) || !/^MC\d{6}-[A-Z0-9]{3,12}$/.test(orderCode)) return response.status(400).json({ error: "Invalid checkout identity" });
  const upstream = await fetch(`https://crm.thayvinhtoan.vn/api/integrations/public/math-coaching-payment-status?checkout_session_id=${encodeURIComponent(sessionId)}&order_code=${encodeURIComponent(orderCode)}`, { cache: "no-store" });
  const payload = await upstream.json().catch(() => ({}));
  if (!upstream.ok) return response.status(upstream.status).json({ error: String(payload.error || "Không đọc được trạng thái") });
  const status = String(payload.checkout?.status || payload.status || "pending");
  const product = String(payload.product || "");
  const upstreamFulfillment = payload.fulfillment && typeof payload.fulfillment === "object" ? payload.fulfillment : {};
  const group = upstreamFulfillment.group && typeof upstreamFulfillment.group === "object" ? upstreamFulfillment.group : {};
  const checkout = payload.checkout && typeof payload.checkout === "object" ? payload.checkout : {};
  const exactCheckout = product === "math_coaching_video_199k"
    && payload.checkoutMode === "video_199k"
    && payload.purchaseType === "video_199k"
    && checkout.checkout_session_id === sessionId
    && checkout.order_code === orderCode
    && Number(checkout.expected_amount) === 199000;
  const paymentVerified = status === "paid"
    && exactCheckout
    && upstreamFulfillment.paymentVerified === true;
  const fulfillmentReady = paymentVerified
    && upstreamFulfillment.ready === true
    && upstreamFulfillment.entitlementSynced === true
    && upstreamFulfillment.schedulerGroupVerified === true
    && /^\d+\.\s*CLB Toán Sơ Đồ\s*-\s*Thầy Vinh$/iu.test(String(group.name || "").trim())
    && /^https:\/\/zalo\.me\/g\/[a-zA-Z0-9_-]+\/?$/.test(String(group.url || ""));
  const fulfillment = fulfillmentReady ? {
    ready: true,
    group: {
      id: String(group.id || ""),
      name: String(group.name || "Nhóm Zalo phụ huynh").slice(0, 120),
      url: String(group.url),
    },
  } : { ready: false };
  response.status(200).json({
    status,
    product,
    paymentVerified,
    fulfillment,
    statusLabel: fulfillmentReady
      ? "Quyền học đã sẵn sàng"
      : paymentVerified
        ? "SePay đã đối soát · đang kích hoạt quyền học"
        : status === "amount_mismatch" || status === "payment_review"
          ? "Giao dịch cần kiểm tra"
          : status === "paid"
            ? "Đang xác minh giao dịch với SePay"
            : "Đang chờ SePay đối soát",
  });
};
