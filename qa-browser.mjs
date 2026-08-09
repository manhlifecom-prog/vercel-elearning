import assert from "node:assert/strict";
import { chromium } from "../crm-revenue-ops/node_modules/playwright/index.mjs";

const baseUrl = process.env.BIMAT_QA_BASE_URL || "http://127.0.0.1:4178";
const confirmationUrl = `${baseUrl}/confirmation-page-5749-8076-4974-9341.html`;
const landingUrl = `${baseUrl}/index.html`;

const browser = await chromium.launch({ headless: true });

async function installSafeRoutes(page, checkoutCounter) {
  await page.route("**/api/integrations/public/math-coaching-quote", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        quote: {
          total: 199000,
          videoTotal: 199000,
          voucherText: "Gói Toán Video 199.000đ",
          allVouchersClaimed: true,
          calculationVersion: "math_coaching_quote_v3_qa",
        },
        productReadiness: {
          product: "math_coaching_video_199k",
          ready: true,
          assetReady: true,
          entitlementMapped: true,
          activeLessonCount: 8,
          courseIds: ["video-199k-qa"],
          mappingVersion: "video_199k_mapping_v1_qa",
          verifiedAt: "2026-08-05T10:00:00.000Z",
        },
        videoBenefits: null,
      }),
    });
  });
  await page.route("**/api/public-workshop-schedule", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        source: "zalo_scheduler",
        fallback: false,
        synchronized: true,
        workshop: {
          startsAt: "2026-08-10T19:30:00+07:00",
          startTime: "19:30",
          weekdayLabel: "Thứ Hai",
          dateLabel: "10/08/2026",
        },
        group: {
          id: "qa-current-scheduler-group",
          name: "02. CLB Toán Sơ Đồ - Thầy Vinh",
          url: "https://zalo.me/g/qaCurrentScheduler123",
        },
      }),
    });
  });
  await page.route("**/api/video-checkout", async (route) => {
    checkoutCounter.count += 1;
    const body = route.request().postDataJSON();
    await new Promise((resolve) => setTimeout(resolve, 160));
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        product: "math_coaching_video_199k",
        checkoutMode: "video_199k",
        purchaseType: "video_199k",
        amount: 199000,
        checkoutSessionId: body.checkout_session_id,
        orderCode: body.order_code,
        payment: {
          bankName: "Ngân hàng QA",
          accountNumber: "0000000000",
          accountName: "TVT QA NO SEND",
          qrUrl: "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=",
        },
      }),
    });
  });
  await page.route("**/api/video-payment-status?**", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        status: "pending",
        product: "math_coaching_video_199k",
        fulfillment: { ready: false },
        statusLabel: "Đang chờ SePay đối soát",
      }),
    });
  });
}

async function verifyViewport(viewport) {
  const page = await browser.newPage({ viewport });
  const checkoutCounter = { count: 0 };
  await installSafeRoutes(page, checkoutCounter);
  await page.addInitScript(() => {
    sessionStorage.setItem("bimat:free-registration:v1", JSON.stringify({
      parent_name: "Phụ huynh QA",
      phone: "0900000000",
      email: "qa-no-send@example.test",
    }));
  });
  await page.goto(confirmationUrl, { waitUntil: "networkidle" });

  const clusters = page.locator("[data-choice-cluster]");
  assert.equal(await clusters.count(), 2, "Thank You must render exactly two choice clusters");
  assert.equal(await page.locator(".js-video-buy-button").count(), 2);
  assert.equal(await page.locator(".js-zalo-link").count(), 3);
  assert.equal(await page.locator(".success-card .hero-decision-cluster .btn").count(), 2, "Hero must show exactly two decisions");
  assert.equal(await page.locator(".success-card .js-video-buy-button").count(), 0, "Hero learn-more action must not start checkout");
  assert.equal(await page.locator("#hero-learn-more").getAttribute("href"), "#video-course-overview");
  assert.equal(await page.locator("video").count(), 0, "Unapproved video must remain absent");
  assert.equal(await page.locator(".success-card .video-offer").count(), 0, "Optional learning must not remain inside the compact confirmation card");
  assert.equal(await page.locator(".learning-section .video-offer").count(), 1, "Optional learning must live in its own lower section");
  assert.equal(await page.getByText("Bí kíp làm chủ tâm lý phòng thi và đi thi cho con", { exact: true }).count(), 2);
  assert.equal(await page.getByText(/Hiện nội dung chưa thể xem/).count(), 2);
  assert.equal(await page.getByText("Quyền truy cập Khóa Video Toán trong 12 tháng", { exact: true }).count(), 0);
  assert.equal(await page.getByText("Xem lại đủ 3 buổi hội thảo trong e-learning khi cần", { exact: true }).count(), 0);

  await page.waitForFunction(() => [...document.querySelectorAll(".js-zalo-link")].every((link) => !link.hidden));
  const zaloHrefs = await page.locator(".js-zalo-link").evaluateAll((links) => links.map((link) => link.href));
  assert.deepEqual(zaloHrefs, [
    "https://zalo.me/g/qaCurrentScheduler123",
    "https://zalo.me/g/qaCurrentScheduler123",
    "https://zalo.me/g/qaCurrentScheduler123",
  ]);
  assert.equal(await page.locator(".hero-decision-cluster .js-zalo-link").textContent(), "Vào nhóm Zalo");
  assert.equal(await page.locator("#brand-avatar").getAttribute("src"), "/assets/clb-toan-so-do-avatar.jpg");
  assert.equal(await page.locator("#brand-avatar").isVisible(), true);
  assert.equal(await page.locator("#brand-avatar-fallback").isHidden(), true);
  const brandGeometry = await page.locator(".brand-mark").evaluate((wrapper) => {
    const image = wrapper.querySelector("img");
    const wrapperRect = wrapper.getBoundingClientRect();
    const imageRect = image.getBoundingClientRect();
    const wrapperStyle = getComputedStyle(wrapper);
    const imageStyle = getComputedStyle(image);
    return {
      wrapperRatio: wrapperRect.width / wrapperRect.height,
      imageRatio: imageRect.width / imageRect.height,
      wrapperRadius: wrapperStyle.borderRadius,
      imageRadius: imageStyle.borderRadius,
      wrapperBackground: wrapperStyle.backgroundColor,
      imageBackground: imageStyle.backgroundColor,
      wrapperBorder: wrapperStyle.borderWidth,
      imageBorder: imageStyle.borderWidth,
      wrapperShadow: wrapperStyle.boxShadow,
      imageShadow: imageStyle.boxShadow,
      wrapperOverflow: wrapperStyle.overflow,
      imageFit: imageStyle.objectFit,
    };
  });
  assert.equal(Math.abs(brandGeometry.wrapperRatio - 1) < 0.01, true);
  assert.equal(Math.abs(brandGeometry.imageRatio - 1) < 0.01, true);
  assert.equal(brandGeometry.wrapperRadius, "50%");
  assert.equal(brandGeometry.imageRadius, "50%");
  assert.equal(brandGeometry.wrapperBackground, "rgba(0, 0, 0, 0)");
  assert.equal(brandGeometry.imageBackground, "rgba(0, 0, 0, 0)");
  assert.equal(brandGeometry.wrapperBorder, "0px");
  assert.equal(brandGeometry.imageBorder, "0px");
  assert.equal(brandGeometry.wrapperShadow, "none");
  assert.equal(brandGeometry.imageShadow, "none");
  assert.equal(brandGeometry.wrapperOverflow, "hidden");
  assert.equal(brandGeometry.imageFit, "cover");
  const teacherPortrait = page.locator(".success-card .visual > img");
  assert.equal(await teacherPortrait.getAttribute("src"), "https://assets.cdn.filesafe.space/Pviksab6nabv4MOTIApM/media/67683d0e46935195395443f5.png");
  assert.equal(await teacherPortrait.getAttribute("alt"), "Thầy Lã Quang Vinh");
  assert.equal(await teacherPortrait.isVisible(), true);
  assert.equal(await teacherPortrait.evaluate((image) => image.complete && image.naturalWidth > 0), true);
  assert.equal(await page.locator(".success-card #group-avatar, .success-card #group-avatar-fallback").count(), 0);
  await page.locator("#zalo-next").waitFor({ state: "visible" });
  const freeZaloQr = await page.locator("#zalo-qr").getAttribute("src");
  assert.match(freeZaloQr || "", /data=https%3A%2F%2Fzalo\.me%2Fg%2FqaCurrentScheduler123$/);
  assert.equal(await page.locator("#video-paid-next").isHidden(), true, "Pending checkout must not expose the paid Zalo state");
  assert.equal(await page.locator("#video-paid-next h3").textContent(), "Đã mua: Khóa Video Toán 199K");
  assert.equal(await page.locator("#video-paid-zalo-qr").getAttribute("src"), null, "Pending checkout must not populate the paid Zalo QR");

  const geometry = await page.evaluate(() => {
    const top = document.querySelector('[data-choice-cluster="top"]').getBoundingClientRect();
    const bottom = document.querySelector('[data-choice-cluster="bottom"]').getBoundingClientRect();
    const details = document.querySelector(".offer-details").getBoundingClientRect();
    const success = document.querySelector(".success-card").getBoundingClientRect();
    const visual = document.querySelector(".success-card .visual").getBoundingClientRect();
    const learning = document.querySelector(".learning-section").getBoundingClientRect();
    const heroDecision = document.querySelector(".hero-decision-cluster").getBoundingClientRect();
    return {
      viewportWidth: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      topBeforeDetails: top.top < details.top,
      bottomAfterDetails: bottom.top > details.top,
      clustersInsideViewport: [top, bottom].every((rect) => rect.left >= -1 && rect.right <= window.innerWidth + 1),
      learningBelowSuccess: learning.top >= success.bottom,
      visualInsideSuccess: visual.top >= success.top - 1 && visual.bottom <= success.bottom + 1,
      visualHeight: visual.height,
      heroDecisionAboveFold: heroDecision.top >= -1 && heroDecision.bottom <= window.innerHeight + 1,
    };
  });
  assert.equal(geometry.documentWidth <= geometry.viewportWidth, true, `Horizontal overflow at ${viewport.width}px`);
  assert.equal(geometry.topBeforeDetails, true);
  assert.equal(geometry.bottomAfterDetails, true);
  assert.equal(geometry.clustersInsideViewport, true);
  assert.equal(geometry.learningBelowSuccess, true, "Optional learning section must begin below confirmation card");
  assert.equal(geometry.visualInsideSuccess, true, "Teacher portrait must stay inside compact upper confirmation card");
  assert.equal(geometry.visualHeight <= (viewport.width >= 1000 ? 480 : 250), true, `Teacher portrait area is too tall at ${viewport.width}px`);
  assert.equal(geometry.heroDecisionAboveFold, true, `Hero decisions must be above the fold at ${viewport.width}px`);

  await page.locator("#hero-learn-more").click();
  await page.waitForFunction(() => document.activeElement?.id === "video-course-overview");
  await page.waitForTimeout(650);
  assert.equal(checkoutCounter.count, 0, "Informational hero CTA must never create a checkout");
  assert.equal(await page.locator("#video-course-overview").evaluate((element) => element === document.activeElement), true);
  const overviewTop = await page.locator("#video-course-overview").evaluate((element) => element.getBoundingClientRect().top);
  assert.equal(overviewTop >= 0 && overviewTop <= 100, true, `Overview must land below header offset at ${viewport.width}px`);
  assert.notEqual(await page.locator("#video-course-details").evaluate((element) => element === document.activeElement), true);

  if (viewport.width >= 1000) {
    await page.evaluate(() => {
      const buttons = document.querySelectorAll(".js-video-buy-button");
      buttons[0].click();
      buttons[1].click();
      buttons[0].click();
    });
    await page.locator("#video-payment-details").waitFor({ state: "visible" });
    assert.equal(checkoutCounter.count, 1, "Repeated clicks across both CTA clusters must create one pending checkout request");
    assert.equal(await page.locator("#video-paid-next").isHidden(), true, "Pending payment must stay fail-closed after checkout creation");
    assert.equal(await page.locator("#video-paid-zalo-qr").getAttribute("src"), null, "Pending payment must not receive a paid Zalo QR");
    await page.locator(".js-video-buy-button").nth(1).click();
    await page.waitForTimeout(80);
    assert.equal(checkoutCounter.count, 1, "Stored canonical pending checkout must be reused");
    const stored = await page.evaluate(() => JSON.parse(sessionStorage.getItem("bimat:video-checkout:v1") || "null"));
    assert.equal(stored.payment.product, "math_coaching_video_199k");
    assert.equal(stored.payment.checkoutMode, "video_199k");
    assert.equal(stored.payment.purchaseType, "video_199k");
    assert.equal(stored.payment.amount, 199000);
  }

  await page.close();
}

async function verifySchedulerFailClosed() {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.route("**/api/integrations/public/math-coaching-quote", (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ quote: null, videoBenefits: null }),
  }));
  await page.route("**/api/public-workshop-schedule", (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({
      ok: true,
      source: "zalo_scheduler",
      fallback: false,
      synchronized: true,
      workshop: { startsAt: "2026-08-10T19:30:00+07:00", startTime: "19:30", weekdayLabel: "Thứ Hai", dateLabel: "10/08/2026" },
      group: { id: "wrong-tenant-group", name: "Nhóm khác", url: "https://zalo.me/g/crossTenantMustNotOpen" },
    }),
  }));
  await page.goto(confirmationUrl, { waitUntil: "networkidle" });
  const heroZalo = page.locator(".hero-decision-cluster .js-zalo-link");
  assert.equal(await heroZalo.isVisible(), true, "Fail-closed Zalo decision should remain understandable");
  assert.equal(await heroZalo.getAttribute("href"), null);
  assert.equal(await heroZalo.getAttribute("aria-disabled"), "true");
  assert.equal(await page.locator('.choice-cluster .js-zalo-link:not([hidden])').count(), 0);
  assert.equal(await page.locator("#zalo-next").isHidden(), true);
  await heroZalo.click();
  assert.match(new URL(page.url()).pathname, /\/confirmation-page-5749-8076-4974-9341(?:\.html)?$/);
  await page.close();
}

async function verifySchedulerSelectedFlexibleWorkshop() {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const flexiblePayload = {
    ok: true,
    source: "zalo_scheduler",
    fallback: false,
    synchronized: true,
    selection: "current_workshop",
    workshop: {
      dateLabel: "07/08/2026",
      name: "Hội thảo bổ sung theo lịch linh hoạt",
      scheduleId: "flexible-20260807",
      startTime: "20:15",
      startsAt: "2026-08-07T20:15:00+07:00",
      weekday: 5,
      weekdayLabel: "Thứ Sáu",
    },
    group: {
      id: "group-flex-current",
      name: "02. CLB Toán Sơ Đồ - Thầy Vinh",
      url: "https://zalo.me/g/flexibleCurrent123",
    },
  };
  await page.route("**/api/public-workshop-schedule", (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify(flexiblePayload),
  }));
  await page.route("**/api/integrations/public/math-coaching-quote", (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ quote: null, videoBenefits: null }),
  }));

  await page.goto(landingUrl, { waitUntil: "networkidle" });
  assert.equal(
    await page.locator("#workshop-date-label").textContent(),
    "Buổi 1 bắt đầu lúc 20:15, Thứ Sáu, ngày 07/08/2026",
    "Landing must display Scheduler's selected flexible workshop instead of recomputing a weekly slot",
  );
  assert.match(await page.locator("#workshop-mode-label").textContent(), /02\. CLB Toán Sơ Đồ - Thầy Vinh/);

  await page.goto(confirmationUrl, { waitUntil: "networkidle" });
  assert.equal(
    await page.locator("#event-label").textContent(),
    "Bắt đầu lúc 20:15, Thứ Sáu, ngày 07/08/2026",
  );
  const currentLinks = await page.locator(".js-zalo-link").evaluateAll((links) => links.map((link) => link.href));
  assert.deepEqual(currentLinks, [
    "https://zalo.me/g/flexibleCurrent123",
    "https://zalo.me/g/flexibleCurrent123",
    "https://zalo.me/g/flexibleCurrent123",
  ]);
  assert.match(await page.locator("#zalo-qr").getAttribute("src") || "", /flexibleCurrent123$/);
  await page.close();
}

async function verifyImmediateWorkshopContextSurvivesTransientRefresh() {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const cachedPayload = {
    storedAt: Date.now(),
    source: "zalo_scheduler",
    fallback: false,
    synchronized: true,
    workshop: {
      startsAt: "2026-08-11T19:30:00+07:00",
      startTime: "19:30",
      weekdayLabel: "Thứ Ba",
      dateLabel: "11/08/2026",
    },
    group: {
      id: "cached-current-group",
      name: "02. CLB Toán Sơ Đồ - Thầy Vinh",
      url: "https://zalo.me/g/cachedCurrent123",
    },
  };
  await page.addInitScript((payload) => {
    sessionStorage.setItem("bimat:workshop-context:v1", JSON.stringify(payload));
  }, cachedPayload);
  await page.route("**/api/integrations/public/math-coaching-quote", (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ quote: null, videoBenefits: null }),
  }));
  let scheduleCalls = 0;
  await page.route("**/api/public-workshop-schedule", async (route) => {
    scheduleCalls += 1;
    if (scheduleCalls < 3) {
      await route.fulfill({ status: 503, contentType: "application/json", body: "{}" });
      return;
    }
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        source: "zalo_scheduler",
        fallback: false,
        synchronized: true,
        workshop: {
          startsAt: "2026-08-12T20:00:00+07:00",
          startTime: "20:00",
          weekdayLabel: "Thứ Tư",
          dateLabel: "12/08/2026",
        },
        group: {
          id: "refreshed-current-group",
          name: "03. CLB Toán Sơ Đồ - Thầy Vinh",
          url: "https://zalo.me/g/refreshedCurrent456",
        },
      }),
    });
  });

  await page.goto(confirmationUrl, { waitUntil: "domcontentloaded" });
  assert.equal(
    await page.locator("#event-label").textContent(),
    "Bắt đầu lúc 19:30, Thứ Ba, ngày 11/08/2026",
    "Verified landing context must render before the Scheduler refresh completes",
  );
  assert.equal(
    await page.locator(".hero-decision-cluster .js-zalo-link").getAttribute("href"),
    "https://zalo.me/g/cachedCurrent123",
  );
  await page.waitForFunction(() => document.querySelector("#event-label")?.textContent?.includes("12/08/2026"), null, { timeout: 6000 });
  assert.equal(scheduleCalls, 3, "Transient Scheduler failures must retry before replacing the cached context");
  assert.equal(
    await page.locator(".hero-decision-cluster .js-zalo-link").getAttribute("href"),
    "https://zalo.me/g/refreshedCurrent456",
  );
  await page.close();
}

async function verifyCanonicalAvatarFallback() {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.route("**/assets/clb-toan-so-do-avatar.jpg", (route) => route.abort());
  await page.route("**/api/integrations/public/math-coaching-quote", (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ quote: null, videoBenefits: null }),
  }));
  await page.route("**/api/public-workshop-schedule", (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ ok: true, source: "zalo_scheduler", fallback: false, synchronized: false, workshop: null, group: null }),
  }));
  await page.goto(confirmationUrl, { waitUntil: "networkidle" });
  assert.equal(await page.locator("#brand-avatar").isHidden(), true);
  assert.equal(await page.locator("#brand-avatar-fallback").isVisible(), true);
  const teacherPortrait = page.locator(".success-card .visual > img");
  assert.equal(await teacherPortrait.getAttribute("src"), "https://assets.cdn.filesafe.space/Pviksab6nabv4MOTIApM/media/67683d0e46935195395443f5.png");
  assert.equal(await teacherPortrait.getAttribute("alt"), "Thầy Lã Quang Vinh");
  assert.equal(await teacherPortrait.isVisible(), true);
  await page.close();
}

async function verifyLandingTrialWithTwelveChildren() {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  let attempts = 0;
  const requests = [];
  await page.route("**/api/public-workshop-schedule", (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({
      ok: true,
      source: "zalo_scheduler",
      fallback: false,
      synchronized: true,
      workshop: { startsAt: "2026-08-10T19:30:00+07:00", startTime: "19:30", weekdayLabel: "Thứ Hai", dateLabel: "10/08/2026" },
      group: { id: "qa-group", name: "02. CLB Toán Sơ Đồ - Thầy Vinh", url: "https://zalo.me/g/qaCurrentScheduler123" },
    }),
  }));
  await page.route("**/api/trial-registration", async (route) => {
    attempts += 1;
    const body = route.request().postDataJSON();
    requests.push({ body, idempotencyKey: route.request().headers()["idempotency-key"] });
    if (attempts === 1) {
      await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ ok: false, error: "QA retry" }) });
      return;
    }
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, requestId: body.request_id, childCount: body.children.length, duplicate: true }),
    });
  });
  await page.goto(landingUrl, { waitUntil: "networkidle" });
  await page.locator(".js-open-trial").first().click();
  await page.locator("#parent_name").fill("Phụ huynh QA");
  await page.locator("#phone").fill("0900000000");
  for (let index = 1; index < 12; index += 1) await page.locator("#add-student-btn").click();
  assert.equal(await page.locator(".student-card").count(), 12, "Trial intake must not impose a five-child cap");
  for (let index = 0; index < 12; index += 1) {
    const card = page.locator(".student-card").nth(index);
    await card.locator('[data-student-field="full_name"]').fill(`Con ${index + 1} QA`);
    await card.locator('[data-student-field="class_or_birth_year"]').fill(`Lớp ${index % 12 + 1}`);
    await card.locator('[data-student-field="goal"]').fill(`Mục tiêu ${index + 1}`);
    await card.locator('[data-student-field="child_note"]').fill(`Ghi chú con ${index + 1}`);
    await card.locator('[data-student-field="academic_note"]').fill(`Học lực ${index + 1}`);
  }
  await page.locator("#submit-btn").click();
  await page.locator("#trial-success").waitFor({ state: "visible", timeout: 8_000 });
  assert.equal(attempts, 2, "Retry must reuse one canonical trial identity");
  assert.equal(requests[0].body.request_id, requests[1].body.request_id);
  assert.equal(requests[0].idempotencyKey, requests[0].body.request_id);
  assert.equal(requests[1].idempotencyKey, requests[1].body.request_id);
  assert.equal(requests[1].body.source_key, "bimat_math_trial");
  assert.equal(requests[1].body.children.length, 12);
  requests[1].body.children.forEach((child, index) => {
    assert.deepEqual(Object.keys(child).sort(), ["academic_note", "child_note", "class_or_birth_year", "full_name", "goal", "ordinal"]);
    assert.equal(child.ordinal, index + 1);
  });
  assert.equal("amount" in requests[1].body, false);
  assert.equal("order_code" in requests[1].body, false);
  assert.match(await page.locator("#trial-success-message").textContent(), /chưa phải đơn hàng hoặc xác nhận thanh toán/i);
  const layout = await page.evaluate(() => ({ width: innerWidth, documentWidth: document.documentElement.scrollWidth }));
  assert.equal(layout.documentWidth <= layout.width, true, "Trial modal must not overflow at 390px");
  await page.close();
}

async function verifyFreeRegistrationSingleSubmit() {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const requests = [];
  let trialCalls = 0;
  await page.route("**/api/public-workshop-schedule", (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({
      ok: true, source: "zalo_scheduler", fallback: false, synchronized: true,
      workshop: { startsAt: "2026-08-10T19:30:00+07:00", startTime: "19:30", weekdayLabel: "Thứ Hai", dateLabel: "10/08/2026" },
      group: { id: "qa-group", name: "02. CLB Toán Sơ Đồ - Thầy Vinh", url: "https://zalo.me/g/qaCurrentScheduler123" },
    }),
  }));
  const captureRegistration = async (route, channel) => {
    requests.push({ channel, body: route.request().postDataJSON() });
    await new Promise((resolve) => setTimeout(resolve, 40));
    await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ ok: true }) });
  };
  await page.route("https://crm.thayvinhtoan.vn/api/integrations/public/clb-toan-so-do-leads", (route) => captureRegistration(route, "crm"));
  await page.route("https://twilight-cell-40d4.manhlife-com.workers.dev/lead", (route) => captureRegistration(route, "fallback"));
  await page.route("**/api/trial-registration", (route) => {
    trialCalls += 1;
    return route.abort();
  });
  await page.goto(landingUrl, { waitUntil: "networkidle" });
  await page.locator(".js-open-register:visible").first().click();
  assert.equal(await page.locator("#trial_interest").isChecked(), false, "Trial checkbox must default to unchecked");
  assert.equal(await page.locator("#student-section").getAttribute("data-open"), "false");
  await page.locator("#parent_name").fill("Phụ huynh QA");
  await page.locator("#phone").fill("0900000000");
  await page.locator("#email").fill("qa-no-send@example.test");
  await page.locator("#lead-form").evaluate((form) => { form.requestSubmit(); form.requestSubmit(); });
  await page.waitForFunction(() => sessionStorage.getItem("bimat:free-registration:v1"));
  assert.equal(requests.length, 2, "One submit may call each configured registration channel exactly once");
  assert.deepEqual(requests.map((item) => item.channel).sort(), ["crm", "fallback"]);
  assert.equal(requests[0].body.request_id, requests[1].body.request_id, "Both channels must share one registration identity");
  assert.match(requests[0].body.request_id, /^[0-9a-f-]{36}$/i);
  assert.equal(requests[0].body.checkout_mode, "free");
  assert.equal(requests[0].body.offer_type, "free");
  assert.equal(requests[0].body.trial_opt_in, false);
  assert.deepEqual(requests[0].body.students, []);
  assert.equal(trialCalls, 0, "Unchecked free registration must not call trial intake");
  assert.equal(await page.locator("#student-section").getAttribute("data-open"), "false");
  await page.close();
}

async function verifyCombinedTrialRegistration() {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const events = [];
  const freeRequests = [];
  const trialRequests = [];
  await page.route("**/api/public-workshop-schedule", (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({
      ok: true, source: "zalo_scheduler", fallback: false, synchronized: true,
      workshop: { startsAt: "2026-08-10T19:30:00+07:00", startTime: "19:30", weekdayLabel: "Thứ Hai", dateLabel: "10/08/2026" },
      group: { id: "qa-group", name: "02. CLB Toán Sơ Đồ - Thầy Vinh", url: "https://zalo.me/g/qaCurrentScheduler123" },
    }),
  }));
  await page.route("**/api/trial-registration", async (route) => {
    events.push("trial");
    const body = route.request().postDataJSON();
    trialRequests.push({ body, idempotencyKey: route.request().headers()["idempotency-key"] });
    await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ ok: true, requestId: body.request_id, childCount: body.children.length }) });
  });
  const captureFree = async (route, channel) => {
    events.push(channel);
    freeRequests.push({ channel, body: route.request().postDataJSON() });
    const firstAttempt = freeRequests.length <= 2;
    await route.fulfill({
      status: firstAttempt ? 503 : 201,
      contentType: "application/json",
      body: JSON.stringify(firstAttempt ? { ok: false, error: "QA free retry" } : { ok: true }),
    });
  };
  await page.route("https://crm.thayvinhtoan.vn/api/integrations/public/clb-toan-so-do-leads", (route) => captureFree(route, "crm"));
  await page.route("https://twilight-cell-40d4.manhlife-com.workers.dev/lead", (route) => captureFree(route, "fallback"));
  await page.goto(landingUrl, { waitUntil: "networkidle" });
  await page.locator(".js-open-register:visible").first().click();
  await page.locator("#parent_name").fill("Phụ huynh QA");
  await page.locator("#phone").fill("0900000000");
  await page.locator("#email").fill("qa-combined-no-send@example.test");
  await page.locator("#trial-choice").click();
  assert.equal(await page.locator("#trial_interest").isChecked(), true);
  assert.equal(await page.locator("#student-section").getAttribute("data-open"), "true");
  assert.equal(
    (await page.locator("#trial-choice .trial-choice-box").textContent()).replace(/\s+/g, " ").trim(),
    "Thầy có lớp Toán kèm cặp chuyên sâu cho con Cha mẹ muốn cho con theo học, Thầy tặng 1 buổi học thử Toán.",
  );
  assert.equal(await page.locator("#submit-btn").textContent(), "Đăng ký 3 buổi Zoom + nhận 1 buổi học thử Toán");
  assert.equal(await page.locator(".student-card").count(), 1);
  await page.locator('[data-student-field="full_name"]').first().fill("Con Một QA");
  await page.locator("#trial-choice").click();
  assert.equal(await page.locator("#trial_interest").isChecked(), false);
  assert.equal(await page.locator("#student-section").getAttribute("data-open"), "false");
  await page.locator("#trial-choice").click();
  assert.equal(await page.locator('[data-student-field="full_name"]').first().inputValue(), "Con Một QA", "Toggle off/on must preserve entered child data");
  const first = page.locator(".student-card").first();
  await first.locator('[data-student-field="class_or_birth_year"]').fill("Lớp 7");
  await first.locator('[data-student-field="goal"]').fill("Chắc nền tảng");
  await first.locator('[data-student-field="child_note"]').fill("Cần luyện bài lạ");
  await first.locator('[data-student-field="academic_note"]').fill("Điểm gần đây 7");
  await page.locator("#add-student-btn").click();
  const second = page.locator(".student-card").nth(1);
  await second.locator('[data-student-field="full_name"]').fill("Con Hai QA");
  await second.locator('[data-student-field="class_or_birth_year"]').fill("Lớp 5");
  await second.locator('[data-student-field="goal"]').fill("Tự tin hơn");
  await second.locator('[data-student-field="child_note"]').fill("Thiếu cẩn thận");
  await second.locator('[data-student-field="academic_note"]').fill("Điểm gần đây 8");
  const layout = await page.evaluate(() => ({ width: innerWidth, documentWidth: document.documentElement.scrollWidth }));
  assert.equal(layout.documentWidth <= layout.width, true, "Combined modal must not overflow at 390px");
  await page.locator("#lead-form").evaluate((form) => { form.requestSubmit(); form.requestSubmit(); });
  await page.waitForFunction(() => document.querySelector("#lead-form")?.dataset.submitting === "false");
  assert.equal(trialRequests.length, 1);
  assert.equal(freeRequests.length, 2);
  assert.equal(await page.locator('[data-student-field="full_name"]').first().inputValue(), "Con Một QA", "Failed free save must retain child data");
  await page.locator("#lead-form").evaluate((form) => { form.requestSubmit(); form.requestSubmit(); });
  await page.waitForFunction(() => sessionStorage.getItem("bimat:free-registration:v1"));
  assert.equal(trialRequests.length, 2, "Combined retry must repeat idempotent trial intake exactly once");
  assert.equal(freeRequests.length, 4, "Each combined attempt must call each free registration channel once");
  assert.equal(events[0], "trial", "Trial intake must complete before free registration channels start");
  assert.equal(trialRequests[0].idempotencyKey, trialRequests[0].body.request_id);
  assert.equal(trialRequests[1].body.request_id, trialRequests[0].body.request_id, "Combined retry must reuse the same trial identity");
  assert.equal(trialRequests[1].idempotencyKey, trialRequests[0].idempotencyKey);
  assert.equal(trialRequests[0].body.children.length, 2);
  assert.equal(freeRequests[0].body.trial_opt_in, false, "Dedicated trial intake owns child profiles");
  assert.deepEqual(freeRequests[0].body.students, []);
  await page.close();
}

async function verifyVideoOfferFailsClosedWithoutCanonicalQuote() {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  let checkoutCalls = 0;
  await page.route("**/api/integrations/public/math-coaching-quote", (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ quote: { total: 199000, videoTotal: 199000, voucherText: "Gói Toán Video 199.000đ", allVouchersClaimed: true, calculationVersion: "math_coaching_quote_v3_qa" }, productReadiness: null }),
  }));
  await page.route("**/api/public-workshop-schedule", (route) => route.fulfill({ status: 503, contentType: "application/json", body: "{}" }));
  await page.route("**/api/video-checkout", (route) => { checkoutCalls += 1; return route.abort(); });
  await page.goto(confirmationUrl, { waitUntil: "networkidle" });
  assert.equal(await page.locator(".js-video-buy-button").first().isDisabled(), true);
  assert.match(await page.locator("#video-offer-readiness").textContent(), /không tạo đơn chuyển khoản/i);
  await page.locator(".js-video-buy-button").first().evaluate((button) => button.click());
  await page.waitForTimeout(80);
  assert.equal(checkoutCalls, 0);
  await page.close();
}

try {
  await verifyViewport({ width: 1440, height: 1000 });
  await verifyViewport({ width: 390, height: 844 });
  await verifySchedulerSelectedFlexibleWorkshop();
  await verifyImmediateWorkshopContextSurvivesTransientRefresh();
  await verifySchedulerFailClosed();
  await verifyCanonicalAvatarFallback();
  await verifyFreeRegistrationSingleSubmit();
  await verifyCombinedTrialRegistration();
  await verifyLandingTrialWithTwelveChildren();
  await verifyVideoOfferFailsClosedWithoutCanonicalQuote();
  console.log("PASS Bí Mật funnel browser QA: Scheduler-selected flexible/current workshop, 12-child trial intake/idempotent retry, CLB branding, above-fold decisions, canonical quote and fail-closed group, desktop + 390px");
} finally {
  await browser.close();
}
