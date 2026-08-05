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
          name: "Nhóm Scheduler QA hiện hành",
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
  assert.equal(await page.locator(".js-zalo-link").count(), 2);
  assert.equal(await page.locator("video").count(), 0, "Unapproved video must remain absent");
  assert.equal(await page.getByText("Bí kíp làm chủ tâm lý phòng thi và đi thi cho con", { exact: true }).count(), 2);
  assert.equal(await page.getByText(/Hiện nội dung chưa thể xem/).count(), 2);
  assert.equal(await page.getByText("Quyền truy cập Khóa Video Toán trong 12 tháng", { exact: true }).count(), 0);
  assert.equal(await page.getByText("Xem lại đủ 3 buổi hội thảo trong e-learning khi cần", { exact: true }).count(), 0);

  await page.waitForFunction(() => [...document.querySelectorAll(".js-zalo-link")].every((link) => !link.hidden));
  const zaloHrefs = await page.locator(".js-zalo-link").evaluateAll((links) => links.map((link) => link.href));
  assert.deepEqual(zaloHrefs, ["https://zalo.me/g/qaCurrentScheduler123", "https://zalo.me/g/qaCurrentScheduler123"]);

  const geometry = await page.evaluate(() => {
    const top = document.querySelector('[data-choice-cluster="top"]').getBoundingClientRect();
    const bottom = document.querySelector('[data-choice-cluster="bottom"]').getBoundingClientRect();
    const details = document.querySelector(".offer-details").getBoundingClientRect();
    return {
      viewportWidth: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      topBeforeDetails: top.top < details.top,
      bottomAfterDetails: bottom.top > details.top,
      clustersInsideViewport: [top, bottom].every((rect) => rect.left >= -1 && rect.right <= window.innerWidth + 1),
    };
  });
  assert.equal(geometry.documentWidth <= geometry.viewportWidth, true, `Horizontal overflow at ${viewport.width}px`);
  assert.equal(geometry.topBeforeDetails, true);
  assert.equal(geometry.bottomAfterDetails, true);
  assert.equal(geometry.clustersInsideViewport, true);

  if (viewport.width >= 1000) {
    await page.evaluate(() => {
      const buttons = document.querySelectorAll(".js-video-buy-button");
      buttons[0].click();
      buttons[1].click();
      buttons[0].click();
    });
    await page.locator("#video-payment-details").waitFor({ state: "visible" });
    assert.equal(checkoutCounter.count, 1, "Repeated clicks across both CTA clusters must create one pending checkout request");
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

try {
  await verifyViewport({ width: 1440, height: 1000 });
  await verifyViewport({ width: 390, height: 844 });
  console.log("PASS Bí Mật Thank You browser QA: desktop + 390px, duplicated CTA, single pending checkout request");
} finally {
  await browser.close();
}
