"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpenCheck, BotMessageSquare, UserRound } from "lucide-react";

export function WorkspaceNav({ isStaff = false }: { isStaff?: boolean; unreadCount?: number; unreadBadge?: React.ReactNode }) {
  const pathname = usePathname();
  const items = [
    { href: "/ai", label: "Thầy Vinh AI", icon: BotMessageSquare },
    { href: "/profile", label: "Tài khoản", icon: UserRound },
    ...(isStaff ? [{ href: "/admin/ai", label: "Giáo án AI", icon: BookOpenCheck }] : []),
  ];
  return (
    <nav className="tva-nav" aria-label="Điều hướng chính">
      {items.map((item) => {
        const Icon = item.icon;
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link prefetch={false} key={item.href} href={item.href} className={active ? "is-active" : ""} aria-current={active ? "page" : undefined}>
            <Icon size={18} aria-hidden="true" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
