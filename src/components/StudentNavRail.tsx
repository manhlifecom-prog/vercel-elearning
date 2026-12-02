"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";

import { STUDENT_NAV_STORAGE_KEY } from "@/lib/student-nav";

export function StudentNavToggle() {
  function toggle(event: React.MouseEvent<HTMLButtonElement>) {
    const next = document.documentElement.dataset.studentNav === "rail" ? "full" : "rail";
    document.documentElement.dataset.studentNav = next;
    event.currentTarget.setAttribute("aria-pressed", String(next === "rail"));
    try { localStorage.setItem(STUDENT_NAV_STORAGE_KEY, next); } catch { /* storage unavailable: choice lasts for this page only */ }
  }

  // Icons and label swap via CSS from <html data-student-nav>, so no hydration flash.
  return (
    <button type="button" className="student-nav-toggle" aria-label="Thu gọn / mở rộng menu" title="Thu gọn / mở rộng menu" onClick={toggle} suppressHydrationWarning>
      <PanelLeftClose size={19} className="when-full" aria-hidden="true" />
      <PanelLeftOpen size={19} className="when-rail" aria-hidden="true" />
      <span>Thu gọn menu</span>
    </button>
  );
}
