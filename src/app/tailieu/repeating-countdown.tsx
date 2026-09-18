"use client";

import { useEffect, useState } from "react";
import { getRepeatingMaterialCountdown } from "@/lib/repeating-material-cycle";
import styles from "./[shortId]/workshop-material.module.css";

export default function RepeatingSevenDayCountdown() {
  const [now, setNow] = useState<number | null>(null);
  const countdown = now === null ? null : getRepeatingMaterialCountdown(now);

  useEffect(() => {
    const initialTimer = window.setTimeout(() => setNow(Date.now()), 0);
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(timer);
    };
  }, []);

  return <aside className={styles.timer} aria-label="Đếm ngược chu kỳ tài liệu 7 ngày">
    <span>Chu kỳ 7 ngày còn lại</span>
    <div>{[[countdown?.days, "Ngày"], [countdown?.hours, "Giờ"], [countdown?.minutes, "Phút"], [countdown?.seconds, "Giây"]].map(([value, label]) => <b key={String(label)}><strong>{typeof value === "number" ? String(value).padStart(2, "0") : "--"}</strong><small>{label}</small></b>)}</div>
    <p className={styles.timerNote}>Khi về 0, đồng hồ tự bắt đầu lại 7 ngày. Link và tài liệu không bị khóa.</p>
  </aside>;
}
