import test from "node:test";
import assert from "node:assert/strict";
import {
  assertLearningManager,
  assertStudentManagementTarget,
  assertStudentProvisionIdentity,
} from "./learning-management-policy";
import { validateAdminRoleChange } from "./admin-role-policy";
test("manager can manage learning but cannot delegate staff privileges", () => {
  const manager = {
    id: "manager",
    role: "manager" as const,
    status: "active" as const,
  };
  assert.doesNotThrow(() => assertLearningManager(manager));
  assert.doesNotThrow(() => assertStudentManagementTarget(manager, "student"));
  for (const role of ["admin", "manager", null])
    assert.throws(() => assertStudentManagementTarget(manager, role));
  for (const role of ["admin", "manager", "student"])
    assert.throws(() =>
      validateAdminRoleChange(manager, { id: "other", status: "active" }, role),
    );
  assert.throws(() =>
    assertLearningManager({ role: "student", status: "active" }),
  );
  assert.throws(() =>
    assertLearningManager({ ...manager, status: "inactive" }),
  );
});

test("student provisioning cannot overwrite a personnel identity", () => {
  for (const restricted of [true, false]) {
    assert.doesNotThrow(() =>
      assertStudentProvisionIdentity(restricted, "student"),
    );
    for (const role of ["admin", "manager"])
      assert.throws(() => assertStudentProvisionIdentity(restricted, role));
  }
  assert.throws(() => assertStudentProvisionIdentity(true, null));
});
