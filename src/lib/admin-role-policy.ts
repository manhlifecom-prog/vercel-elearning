import type { AppUser } from "./types";

export function validateAdminRoleChange(actor: Pick<AppUser, "id" | "role" | "status"> | null, target: { id: string; status: string } | null, role: string) {
  if (!actor || actor.role !== "admin" || actor.status !== "active") throw new Error("Bạn không có quyền quản trị.");
  if (role !== "admin" && role !== "manager" && role !== "student") throw new Error("Vai trò không hợp lệ.");
  if (!target) throw new Error("Nhân sự cần đăng nhập khu học một lần để có tài khoản trước khi được cấp quyền.");
  if (target.id === actor.id && role !== "admin") throw new Error("Không thể tự thu hồi quyền quản trị của mình.");
  if ((role === "admin" || role === "manager") && target.status !== "active") throw new Error("Chỉ cấp quyền cho tài khoản đang hoạt động.");
}
