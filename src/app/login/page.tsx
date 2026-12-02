import "../login-admin-compact.css";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { freeGiftLearningUrl } from "@/lib/app-origin";
import { LoginForm } from "@/components/LoginForm";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reason?: string; auth?: string; mode?: string }> }) {
  const user = await getCurrentUser();
  if (user) redirect(freeGiftLearningUrl());
  const query = await searchParams;
  const reason = query.reason || query.auth;
  const notices: Record<string, string> = {
    concurrent: "Tài khoản đang được dùng trên thiết bị khác. Đăng nhập lại để tiếp tục.",
    invalid_credentials: "Email hoặc mật khẩu không đúng.",
    not_authorized: "Tài khoản chưa được duyệt hoặc đã bị khóa.",
    gift_unavailable: "Kho học đang được đồng bộ. Vui lòng thử lại sau ít phút.",
    session_unavailable: "Chưa tạo được phiên đăng nhập. Vui lòng thử lại.",
    google_error: "Chưa đăng nhập được bằng Google. Vui lòng thử lại hoặc dùng email và mật khẩu.",
  };
  return <main className="login-wrap"><LoginForm notice={reason ? notices[reason] || "Vui lòng đăng nhập để tiếp tục." : ""} mode={query.mode === "register" ? "register" : "login"} /></main>;
}
