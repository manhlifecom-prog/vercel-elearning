import Link from "next/link";
import { Users, FileText, BotMessageSquare, ShieldCheck, ChartNoAxesCombined, ArrowLeft, Wallet, KeyRound, MessageSquare } from "lucide-react";
// Quản trị Thầy Vinh AI: Giáo án AI là mục chính; học sinh & tài khoản để phụ.
// Chỉ ẩn khóa học / video / soạn bài (file vẫn giữ); mọi tính năng quản lý khác còn nguyên.
const entries = [
  ["teachers", "Giáo án AI", "/admin/ai", BotMessageSquare],
  ["documents", "Tài liệu & đề", "/admin/ai?view=documents", FileText],
  ["usage", "Lượt dùng & token", "/admin/ai?view=usage", ChartNoAxesCombined],
  ["billing", "Chi phí & ngân sách AI", "/admin/billing", Wallet],
  ["members", "Học sinh & tài khoản", "/admin?tab=members", Users],
  ["enrollments", "Quyền học sinh", "/admin?tab=enrollments", KeyRound],
  ["communications", "Thông báo & hỗ trợ", "/admin/communications", MessageSquare],
  ["staff", "Admin & quản lý", "/admin?tab=staff", ShieldCheck],
] as const;
export default function AdminNavigation({
  section,
  role,
}: {
  section: string;
  role: "admin" | "manager" | "student";
}) {
  return (
    <aside className="management-sidebar">
      <div className="management-label">Quản trị Thầy Vinh AI</div>
      <nav aria-label="Menu quản trị">
        {entries
          .filter(
            ([id]) =>
              role === "admin" || !["staff", "communications", "billing"].includes(id),
          )
          .map(([id, label, href, Icon]) => (
            <Link
              key={id}
              prefetch={false}
              href={href}
              title={label}
              aria-label={label}
              aria-current={section === id ? "page" : undefined}
            >
              <Icon size={19} />
              <span>{label}</span>
            </Link>
          ))}
      </nav>
      <Link className="management-return" href="/ai" title="Về Thầy Vinh AI">
        <ArrowLeft size={18} />
        <span>Về Thầy Vinh AI</span>
      </Link>
    </aside>
  );
}
