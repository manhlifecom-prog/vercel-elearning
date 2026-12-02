"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, BotMessageSquare, ClipboardCheck, BookOpen, CalendarDays, CircleHelp, LayoutDashboard, LibraryBig, PackageOpen, Target, UserRound } from "lucide-react";

const groups = [
  { title: "Học tập", items: [
    { href: "/dashboard", label: "Tổng quan", icon: LayoutDashboard },
    { href: "/courses", label: "Khóa học của tôi", icon: BookOpen },
    { href: "/ai", label: "Thầy Vinh AI", icon: BotMessageSquare },
    { href: "/tests", label: "Bài kiểm tra", icon: ClipboardCheck },
    { href: "/progress", label: "Tiến độ học", icon: Target },
  ]},
  { title: "Tài khoản", items: [
    { href: "/profile", label: "Hồ sơ", icon: UserRound },
    { href: "/notifications", label: "Thông báo", icon: Bell, count: true },
  ]},
  { title: "Khám phá", items: [
    { href: "/catalog", label: "Kho khóa học", icon: LibraryBig },
    { href: "/products", label: "Sản phẩm bổ trợ", icon: PackageOpen },
    { href: "https://thayvinhtoan.vn/mathcoaching", label: "Math Coaching", icon: CalendarDays, external: true },
    { href: "/support", label: "Hỗ trợ", icon: CircleHelp },
  ]},
] as const;

export function WorkspaceNav({ unreadCount, unreadBadge }: { unreadCount: number; unreadBadge?: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  return groups.map((group) => (
    <section className="student-nav-group" key={group.title}>
      <h2>{group.title}</h2>
      <nav>{group.items.map((item) => {
        const Icon = item.icon;
        const external = "external" in item && item.external;
        const active = !external && (pathname === item.href || pathname.startsWith(`${item.href}/`) || (item.href === "/courses" && pathname.startsWith("/learn/")));
        const content = <><Icon size={19} aria-hidden="true" /> <span className="student-nav-label">{item.label}</span>{"count" in item ? unreadBadge || (unreadCount ? <b className="nav-count">{unreadCount > 99 ? "99+" : unreadCount}</b> : null) : null}</>;
        return external ? <a href={item.href} key={item.href} data-tooltip={item.label}>{content}</a> : <Link data-tooltip={item.label} prefetch={false} onMouseEnter={() => router.prefetch(item.href)} onFocus={() => router.prefetch(item.href)} className={active ? "is-active" : ""} href={item.href} key={item.href}>{content}</Link>;
      })}</nav>
    </section>
  ));
}
