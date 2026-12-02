import Link from "next/link";
import {
  Users,
  BookOpen,
  FileText,
  BotMessageSquare,
  ShieldCheck,
  Video,
  KeyRound,
  ChartNoAxesCombined,
  MessageSquare,
  ArrowLeft,
  Wallet,
} from "lucide-react";
const entries = [
  ["members", "Tài khoản học sinh", "/admin?tab=members", Users],
  ["staff", "Admin & quản lý", "/admin?tab=staff", ShieldCheck],
  ["courses", "Khóa học", "/admin?tab=courses", BookOpen],
  ["content", "Video bài giảng", "/admin?tab=content", Video],
  ["enrollments", "Quyền học", "/admin?tab=enrollments", KeyRound],
  ["teachers", "Giáo viên AI", "/admin/ai", BotMessageSquare],
  ["documents", "Kho đề", "/admin/ai?view=documents", FileText],
  ["usage", "Token sử dụng", "/admin/ai?view=usage", ChartNoAxesCombined],
  ["billing", "Ngân sách & thanh toán", "/admin/billing", Wallet],
  [
    "communications",
    "Thông báo & hỗ trợ",
    "/admin/communications",
    MessageSquare,
  ],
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
      <div className="management-label">Quản trị khu học</div>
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
      <Link className="management-return" href="/courses" title="Về khu học">
        <ArrowLeft size={18} />
        <span>Về khu học</span>
      </Link>
    </aside>
  );
}
