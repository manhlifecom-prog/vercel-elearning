import assert from "node:assert/strict";
import { chromium } from "../crm-revenue-ops/node_modules/playwright/index.mjs";

const baseUrl = process.env.BIMAT_QA_BASE_URL || "http://127.0.0.1:4178";
const confirmationUrl = `${baseUrl}/confirmation-page-5749-8076-4974-9341.html`;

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
          calculationVersion: "math_coaching_quote_v3_qa",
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

try {
  await verifyViewport({ width: 1440, height: 1000 });
  await verifyViewport({ width: 390, height: 844 });
  await verifySchedulerFailClosed();
  await verifyCanonicalAvatarFallback();
  console.log("PASS Bí Mật Thank You browser QA: CLB logo-only branding, preserved teacher portrait, above-fold decisions, Scheduler fail-closed, desktop + 390px");
} finally {
  await browser.close();
}
