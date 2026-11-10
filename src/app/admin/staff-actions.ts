"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser, requireAdmin } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/server";
import { TVT_MEMBERSHIP_TENANT } from "@/lib/membership";
import { validateAdminRoleChange } from "@/lib/admin-role-policy";

export async function listPortalAdministrators() {
  const actor = await getCurrentUser();
  if (!actor) throw new Error("Vui lòng đăng nhập lại.");
  requireAdmin(actor);
  const client = createAdminSupabaseClient();
  if (!client) throw new Error("Chưa kết nối được quản trị.");
  const { data, error } = await client.from("elearning_profiles").select("id,email,full_name,status,role").eq("tenant_key", TVT_MEMBERSHIP_TENANT).in("role", ["admin","manager"]).order("full_name").limit(100);
  if (error) throw new Error("Chưa tải được danh sách quản trị viên.");
  return data || [];
}

export async function setPortalAdministrator(input: { email: string; role: "admin" | "manager" | "student" }) {
  try {
  const actor = await getCurrentUser();
  if (!actor) throw new Error("Vui lòng đăng nhập lại.");
  requireAdmin(actor);
  const email = String(input.email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Email không hợp lệ.");
  const client = createAdminSupabaseClient();
  if (!client) throw new Error("Chưa kết nối được quản trị.");
  const { data: target, error: loadError } = await client.from("elearning_profiles").select("id,status").eq("tenant_key", TVT_MEMBERSHIP_TENANT).eq("email", email).maybeSingle();
  if (loadError) throw new Error("Chưa kiểm tra được tài khoản nhân sự.");
  validateAdminRoleChange(actor, target, input.role);
  const { data, error } = await client.from("elearning_profiles").update({ role: input.role, updated_at: new Date().toISOString() }).eq("tenant_key", TVT_MEMBERSHIP_TENANT).eq("id", target!.id).select("id,role").single();
  if (error || data?.role !== input.role) throw new Error("Chưa cập nhật được quyền.");
  revalidatePath("/admin");
  return { ok: true as const };
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Chưa cập nhật được quyền." };
  }
}
