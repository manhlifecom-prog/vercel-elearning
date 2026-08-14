import assert from "node:assert/strict";
import test from "node:test";

process.env.PASSWORD_RECOVERY_COOKIE_SECRET = "test-only-password-recovery-secret-with-enough-entropy";

test("password recovery context keeps the email for five minutes and rejects tampering", async () => {
  const {
    createPasswordRecoveryContext,
    PASSWORD_RECOVERY_TTL_SECONDS,
    readPasswordRecoveryContext,
  } = await import("./password-recovery");
  const now = 1_700_000_000_000;
  const value = createPasswordRecoveryContext(" Student@Example.com ", now);
  assert.equal(PASSWORD_RECOVERY_TTL_SECONDS, 300);
  assert.deepEqual(readPasswordRecoveryContext(value, now + 299_000), {
    email: "student@example.com",
    expiresAt: now + 300_000,
  });
  assert.equal(readPasswordRecoveryContext(value, now + 300_000), null);
  assert.equal(readPasswordRecoveryContext(`${value}tampered`, now), null);
});
