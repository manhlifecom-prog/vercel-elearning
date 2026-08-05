import assert from "node:assert/strict";
import test from "node:test";
import { shouldIssueMemberPassword } from "./member-password-policy";

test("bank provisioning can explicitly issue an email/password backup for an existing Google member", () => {
  assert.equal(shouldIssueMemberPassword({ existingMember: true, issuePassword: true, source: "crm_auto" }), true);
});

test("background CRM renewals do not silently rotate an existing member password", () => {
  assert.equal(shouldIssueMemberPassword({ existingMember: true, source: "crm_auto" }), false);
});

test("new and manual accounts still receive a password", () => {
  assert.equal(shouldIssueMemberPassword({ existingMember: false, source: "crm_auto" }), true);
  assert.equal(shouldIssueMemberPassword({ existingMember: true, source: "crm_manual" }), true);
});
