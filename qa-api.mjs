import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const trialHandler = require("./api/trial-registration.js");
const checkoutHandler = require("./api/video-checkout.js");
const statusHandler = require("./api/video-payment-status.js");
const scheduleHandler = require("./api/public-workshop-schedule.js");

function responseRecorder() {
  return {
    body: null,
    code: 200,
    headers: {},
    json(value) { this.body = value; return this; },
    setHeader(key, value) { this.headers[key.toLowerCase()] = value; },
    status(value) { this.code = value; return this; },
  };
}

const originalFetch = globalThis.fetch;
const originalEnv = { ...process.env };

try {
  process.env.ZALO_SCHEDULER_URL = "https://scheduler.qa.test";
  process.env.ZALO_SCHEDULER_API_KEY = "scheduler-qa-key";
  const flexibleWorkshop = {
    dateLabel: "07/08/2026",
    name: "Hội thảo bổ sung theo lịch linh hoạt",
    scheduleId: "flexible-20260807",
    startTime: "20:15",
    startsAt: "2026-08-07T20:15:00+07:00",
    weekday: 5,
    weekdayLabel: "Thứ Sáu",
  };
  const currentGroup = {
    id: "group-flex-current",
    name: "02. CLB Toán Sơ Đồ - Thầy Vinh",
    url: "https://zalo.me/g/flexibleCurrent123",
  };
  globalThis.fetch = async (url, options) => {
    assert.equal(String(url), "https://scheduler.qa.test/zalo-group-rotation");
    assert.equal(options.headers["x-api-key"], "scheduler-qa-key");
    return new Response(JSON.stringify({
      ok: true,
      currentWorkshop: { fallback: false, synchronized: true, workshop: flexibleWorkshop, group: currentGroup },
      activeGroup: { id: "other-active", name: "03. CLB Toán Sơ Đồ - Thầy Vinh", url: "https://zalo.me/g/mustNotReplaceCurrent" },
      weeklySchedules: [
        { id: "weekly-mon", enabled: true, automationMode: "automatic", scheduleKind: "fixed_weekly", weekday: 1, startTime: "19:30" },
        { id: "weekly-tue", enabled: true, automationMode: "automatic", scheduleKind: "fixed_weekly", weekday: 2, startTime: "19:30" },
        { id: "weekly-wed", enabled: true, automationMode: "automatic", scheduleKind: "fixed_weekly", weekday: 3, startTime: "19:30" },
      ],
    }), { status: 200 });
  };
  const flexibleResponse = responseRecorder();
  await scheduleHandler({}, flexibleResponse);
  assert.equal(flexibleResponse.code, 200);
  assert.equal(flexibleResponse.body.selection, "current_workshop");
  assert.equal(flexibleResponse.body.synchronized, true);
  assert.deepEqual(flexibleResponse.body.workshop, flexibleWorkshop);
  assert.deepEqual(flexibleResponse.body.group, currentGroup);
  assert.deepEqual(flexibleResponse.body.upcoming[0], flexibleWorkshop, "Scheduler-selected flexible workshop must lead the public payload");

  globalThis.fetch = async () => new Response(JSON.stringify({
    ok: true,
    currentWorkshop: {
      fallback: true,
      synchronized: true,
      workshop: flexibleWorkshop,
      group: { id: "old-group", name: "22. CLB Toán Sơ Đồ - Thầy Vinh", url: "https://zalo.me/g/oldGroupMustNotReturn" },
    },
    activeGroup: currentGroup,
    weeklySchedules: [
      {
        id: "weekly-mon",
        enabled: true,
        automationMode: "automatic",
        scheduleKind: "fixed_weekly",
        weekday: 1,
        startTime: "19:30",
        groupSelectionMode: "fixed",
        fixedGroupId: currentGroup.id,
      },
      { id: "weekly-tue", enabled: true, automationMode: "automatic", scheduleKind: "fixed_weekly", weekday: 2, startTime: "19:30" },
      { id: "weekly-wed", enabled: true, automationMode: "automatic", scheduleKind: "fixed_weekly", weekday: 3, startTime: "19:30" },
    ],
  }), { status: 200 });
  const automaticResponse = responseRecorder();
  await scheduleHandler({}, automaticResponse);
  assert.equal(automaticResponse.body.selection, "automatic_weekly");
  assert.equal(automaticResponse.body.synchronized, true);
  assert.equal(automaticResponse.body.workshop.scheduleId, "weekly-mon");
  assert.equal(automaticResponse.body.workshop.startTime, "19:30");
  assert.deepEqual(automaticResponse.body.group, currentGroup);
  assert.notEqual(automaticResponse.body.group.url, "https://zalo.me/g/oldGroupMustNotReturn");

  globalThis.fetch = async () => new Response(JSON.stringify({
    ok: true,
    currentWorkshop: {
      fallback: false,
      synchronized: true,
      workshop: flexibleWorkshop,
      group: { id: "cross-tenant", name: "Brisky Academy", url: "https://zalo.me/g/crossTenantMustNotReturn" },
    },
    activeGroup: { id: "cross-tenant", name: "Brisky Academy", url: "https://zalo.me/g/crossTenantMustNotReturn" },
    weeklySchedules: [
      { id: "weekly-mon", enabled: true, automationMode: "automatic", scheduleKind: "fixed_weekly", weekday: 1, startTime: "19:30" },
      { id: "weekly-tue", enabled: true, automationMode: "automatic", scheduleKind: "fixed_weekly", weekday: 2, startTime: "19:30" },
      { id: "weekly-wed", enabled: true, automationMode: "automatic", scheduleKind: "fixed_weekly", weekday: 3, startTime: "19:30" },
    ],
  }), { status: 200 });
  const failClosedResponse = responseRecorder();
  await scheduleHandler({}, failClosedResponse);
  assert.equal(failClosedResponse.body.synchronized, false);
  assert.equal(failClosedResponse.body.selection, null);
  assert.equal(failClosedResponse.body.workshop, null);
  assert.equal(failClosedResponse.body.group, null);
  assert.equal(failClosedResponse.body.upcoming.length, 3, "Canonical automatic dates may remain informational without exposing an unsynchronized group");

  globalThis.fetch = async () => new Response(JSON.stringify({
    ok: true,
    currentWorkshop: {
      fallback: true,
      synchronized: false,
      workshop: flexibleWorkshop,
      group: { id: "old-group", name: "22. CLB Toán Sơ Đồ - Thầy Vinh", url: "https://zalo.me/g/oldGroupMustNotReturn" },
    },
    activeGroup: currentGroup,
    weeklySchedules: [
      { id: "weekly-mon", enabled: true, automationMode: "automatic", scheduleKind: "fixed_weekly", weekday: 1, startTime: "19:30" },
      { id: "weekly-tue", enabled: true, automationMode: "automatic", scheduleKind: "fixed_weekly", weekday: 2, startTime: "19:30" },
      { id: "weekly-wed", enabled: true, automationMode: "automatic", scheduleKind: "fixed_weekly", weekday: 3, startTime: "19:30" },
    ],
  }), { status: 200 });
  const schedulerActiveGroupResponse = responseRecorder();
  await scheduleHandler({}, schedulerActiveGroupResponse);
  assert.equal(schedulerActiveGroupResponse.body.synchronized, true);
  assert.equal(schedulerActiveGroupResponse.body.selection, "automatic_weekly");
  assert.ok(["weekly-mon", "weekly-tue", "weekly-wed"].includes(schedulerActiveGroupResponse.body.workshop.scheduleId));
  assert.deepEqual(schedulerActiveGroupResponse.body.group, currentGroup);
  assert.notEqual(schedulerActiveGroupResponse.body.group.url, "https://zalo.me/g/oldGroupMustNotReturn");

  globalThis.fetch = async () => new Response(JSON.stringify({
    ok: true,
    currentWorkshop: { fallback: false, synchronized: false, workshop: flexibleWorkshop, group: null },
    activeGroup: null,
    weeklySchedules: [
      {
        id: "weekly-mon",
        enabled: true,
        automationMode: "automatic",
        scheduleKind: "fixed_weekly",
        weekday: 1,
        startTime: "19:30",
        assignedGroups: [
          { name: "02. CLB Toán Sơ Đồ - Thầy Vinh", url: "https://zalo.me/g/scheduledCurrent123", status: "open" },
          { name: "Brisky Academy", url: "https://zalo.me/g/crossTenantMustNotReturn", status: "open" },
        ],
      },
      { id: "weekly-tue", enabled: true, automationMode: "automatic", scheduleKind: "fixed_weekly", weekday: 2, startTime: "19:30" },
      { id: "weekly-wed", enabled: true, automationMode: "automatic", scheduleKind: "fixed_weekly", weekday: 3, startTime: "19:30" },
    ],
  }), { status: 200 });
  const scheduledGroupResponse = responseRecorder();
  await scheduleHandler({}, scheduledGroupResponse);
  assert.equal(scheduledGroupResponse.body.synchronized, true);
  assert.equal(scheduledGroupResponse.body.selection, "scheduled_group");
  assert.equal(scheduledGroupResponse.body.workshop.scheduleId, "weekly-mon");
  assert.equal(scheduledGroupResponse.body.group.name, "02. CLB Toán Sơ Đồ - Thầy Vinh");
  assert.equal(scheduledGroupResponse.body.group.url, "https://zalo.me/g/scheduledCurrent123");

  process.env.BIMAT_TRIAL_INGEST_SECRET = "q".repeat(40);
  process.env.BIMAT_TRIAL_SUPABASE_URL = "https://qa-trial.supabase.co";
  process.env.BIMAT_TRIAL_SUPABASE_ANON_KEY = "a".repeat(120);
  const requestId = "123e4567-e89b-42d3-a456-426614174000";
  const children = Array.from({ length: 12 }, (_, index) => ({
    ordinal: index + 1,
    full_name: `Con ${index + 1}`,
    class_or_birth_year: `Lớp ${index % 12 + 1}`,
    goal: `Mục tiêu ${index + 1}`,
    child_note: `Ghi chú ${index + 1}`,
    academic_note: `Học lực ${index + 1}`,
  }));
  let trialCalls = 0;
  globalThis.fetch = async (_url, options) => {
    trialCalls += 1;
    const forwarded = JSON.parse(options.body);
    assert.equal(forwarded.payload.request_id, requestId);
    assert.equal(forwarded.payload.children.length, 12);
    return new Response(JSON.stringify({ request_id: requestId, child_count: 12, duplicate: true }), { status: 201 });
  };
  const trialResponse = responseRecorder();
  await trialHandler({
    method: "POST",
    headers: { "idempotency-key": requestId },
    body: {
      request_id: requestId,
      source_key: "bimat_math_trial",
      parent: { full_name: "Phụ huynh QA", phone: "0900000000", email: "" },
      children,
      tracking: {},
    },
  }, trialResponse);
  assert.equal(trialResponse.code, 201);
  assert.deepEqual(trialResponse.body, { ok: true, requestId, childCount: 12, duplicate: true });
  assert.equal(trialCalls, 1);

  const malformedTrialResponse = responseRecorder();
  await trialHandler({
    method: "POST",
    headers: { "idempotency-key": requestId },
    body: { request_id: requestId, source_key: "bimat_math_trial", parent: { full_name: "QA", phone: "0900000000", email: "" }, children: [{ ...children[0], ordinal: 2 }], tracking: {} },
  }, malformedTrialResponse);
  assert.equal(malformedTrialResponse.code, 400);
  assert.equal(trialCalls, 1, "Invalid child structure must fail before the canonical RPC");

  process.env.VIDEO_199K_ASSETS_READY = "1";
  process.env.VIDEO_PAYMENT_BANK_CODE = "QA";
  process.env.VIDEO_PAYMENT_BANK_NAME = "Ngân hàng QA";
  process.env.VIDEO_PAYMENT_ACCOUNT = "0000000000";
  process.env.VIDEO_PAYMENT_ACCOUNT_NAME = "TVT QA NO SEND";
  const checkoutSessionId = "bimat_video_qa_session_123";
  const orderCode = "MC260805-QA123";
  const canonicalQuote = {
    total: 199000,
    videoTotal: 199000,
    voucherText: "Gói Toán Video 199.000đ",
    allVouchersClaimed: true,
    calculationVersion: "math_coaching_quote_v3_qa",
  };
  const productReadiness = {
    product: "math_coaching_video_199k",
    ready: true,
    assetReady: true,
    entitlementMapped: true,
    activeLessonCount: 8,
    courseIds: ["video-199k-qa"],
    mappingVersion: "video_199k_mapping_v1_qa",
    verifiedAt: "2026-08-05T10:00:00.000Z",
  };
  let leadCalls = 0;
  globalThis.fetch = async (url, options) => {
    if (String(url).endsWith("math-coaching-quote")) return new Response(JSON.stringify({ quote: canonicalQuote, productReadiness }), { status: 200 });
    leadCalls += 1;
    assert.equal(options.headers["Idempotency-Key"], checkoutSessionId);
    const body = JSON.parse(options.body);
    assert.equal(body.checkout_mode, "video_199k");
    assert.equal(body.purchase_type, "video_199k");
    assert.equal(body.course_plan, "short");
    assert.notEqual(body.course_plan, "option_3");
    return new Response(JSON.stringify({ checkout: { checkout_session_id: checkoutSessionId, order_code: orderCode }, quote: canonicalQuote }), { status: 201 });
  };
  const checkoutResponse = responseRecorder();
  await checkoutHandler({
    method: "POST",
    headers: { "idempotency-key": checkoutSessionId },
    body: { parent_name: "Phụ huynh QA", phone: "0900000000", email: "qa-no-send@example.test", checkout_session_id: checkoutSessionId, order_code: orderCode },
  }, checkoutResponse);
  assert.equal(checkoutResponse.code, 201);
  assert.equal(checkoutResponse.body.product, "math_coaching_video_199k");
  assert.equal(checkoutResponse.body.amount, 199000);
  assert.equal(leadCalls, 1);

  globalThis.fetch = async (url) => String(url).endsWith("math-coaching-quote")
    ? new Response(JSON.stringify({ quote: { ...canonicalQuote, voucherText: "wrong" }, productReadiness }), { status: 200 })
    : (() => { throw new Error("Lead creation must stay blocked"); })();
  const blockedCheckout = responseRecorder();
  await checkoutHandler({
    method: "POST",
    headers: { "idempotency-key": checkoutSessionId },
    body: { parent_name: "Phụ huynh QA", phone: "0900000000", email: "qa-no-send@example.test", checkout_session_id: checkoutSessionId, order_code: orderCode },
  }, blockedCheckout);
  assert.equal(blockedCheckout.code, 503);

  globalThis.fetch = async (url) => String(url).endsWith("math-coaching-quote")
    ? new Response(JSON.stringify({ quote: canonicalQuote, productReadiness: null }), { status: 200 })
    : (() => { throw new Error("Lead creation must stay blocked without exact product assets"); })();
  const unmappedCheckout = responseRecorder();
  await checkoutHandler({
    method: "POST",
    headers: { "idempotency-key": checkoutSessionId },
    body: { parent_name: "Phụ huynh QA", phone: "0900000000", email: "qa-no-send@example.test", checkout_session_id: checkoutSessionId, order_code: orderCode },
  }, unmappedCheckout);
  assert.equal(unmappedCheckout.code, 503);

  const readyPayload = {
    status: "paid",
    product: "math_coaching_video_199k",
    checkoutMode: "video_199k",
    purchaseType: "video_199k",
    checkout: { checkout_session_id: checkoutSessionId, order_code: orderCode, expected_amount: 199000 },
    fulfillment: {
      ready: true,
      paymentVerified: true,
      entitlementSynced: true,
      schedulerGroupVerified: true,
      group: { id: "group-current", name: "02. CLB Toán Sơ Đồ - Thầy Vinh", url: "https://zalo.me/g/currentGroup123" },
    },
  };
  globalThis.fetch = async () => new Response(JSON.stringify(readyPayload), { status: 200 });
  const paidResponse = responseRecorder();
  await statusHandler({ query: { checkout_session_id: checkoutSessionId, order_code: orderCode } }, paidResponse);
  assert.equal(paidResponse.body.fulfillment.ready, true);
  assert.equal(paidResponse.body.fulfillment.group.url, "https://zalo.me/g/currentGroup123");

  globalThis.fetch = async () => new Response(JSON.stringify({ ...readyPayload, fulfillment: { ...readyPayload.fulfillment, paymentVerified: false } }), { status: 200 });
  const unsafePaidResponse = responseRecorder();
  await statusHandler({ query: { checkout_session_id: checkoutSessionId, order_code: orderCode } }, unsafePaidResponse);
  assert.deepEqual(unsafePaidResponse.body.fulfillment, { ready: false });
  assert.equal(unsafePaidResponse.body.paymentVerified, false);
  assert.equal(unsafePaidResponse.body.statusLabel, "Đang xác minh giao dịch với SePay");

  console.log("PASS Bí Mật API contracts: Scheduler current/flexible priority, synchronized weekly fallback, structured trial, idempotency, quote-before-order, exact video product and paid fulfillment gates");
} finally {
  globalThis.fetch = originalFetch;
  for (const key of Object.keys(process.env)) if (!(key in originalEnv)) delete process.env[key];
  Object.assign(process.env, originalEnv);
}
