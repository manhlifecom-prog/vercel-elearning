import assert from "node:assert/strict";
import test from "node:test";
import { validateAdminRoleChange } from "./admin-role-policy";
const admin = { id: "owner", role: "admin" as const, status: "active" as const };
test("only active admins can delegate management to existing active accounts", () => {
  assert.doesNotThrow(() => validateAdminRoleChange(admin, { id: "staff", status: "active" }, "admin"));
  assert.doesNotThrow(() => validateAdminRoleChange(admin, { id: "staff", status: "active" }, "student"));
  assert.doesNotThrow(() => validateAdminRoleChange(admin, { id: "staff", status: "active" }, "manager"));
  for (const actor of [null, { ...admin, role: "student" as const }, { ...admin, status: "inactive" as const }]) assert.throws(() => validateAdminRoleChange(actor, { id: "staff", status: "active" }, "admin"));
  assert.throws(() => validateAdminRoleChange(admin, { id: "owner", status: "active" }, "student"));
  assert.throws(() => validateAdminRoleChange(admin, null, "admin"));
  assert.throws(() => validateAdminRoleChange(admin, { id: "staff", status: "inactive" }, "admin"));
  assert.throws(() => validateAdminRoleChange(admin, { id: "staff", status: "active" }, "invalid"));
});
