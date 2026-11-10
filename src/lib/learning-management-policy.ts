export type LearningActor = { role: string; status?: string } | null;
export function canManageLearning(actor: LearningActor) {
  return Boolean(
    actor &&
      (actor.role === "admin" || actor.role === "manager") &&
      (!actor.status || actor.status === "active"),
  );
}
export function assertLearningManager(actor: LearningActor) {
  if (!canManageLearning(actor))
    throw new Error("Bạn không có quyền quản lý khu học.");
}
export function assertStudentManagementTarget(
  actor: LearningActor,
  targetRole: string | null,
) {
  assertLearningManager(actor);
  if (actor?.role === "manager" && targetRole !== "student")
    throw new Error(
      "Quản lý chỉ được thao tác tài khoản học sinh; tài khoản nhân sự do admin quản lý.",
    );
}

export function assertStudentProvisionIdentity(
  studentOnly: boolean,
  targetRole: string | null,
) {
  if (
    targetRole === "admin" ||
    targetRole === "manager" ||
    (studentOnly && targetRole !== "student")
  )
    throw new Error(
      "Tài khoản nhân sự hoặc tài khoản ngoài danh sách học sinh cần được admin xử lý tại phần nhân sự.",
    );
}
