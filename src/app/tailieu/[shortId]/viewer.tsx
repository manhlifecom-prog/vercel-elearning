"use client";

import { useEffect, useState } from "react";
import styles from "./workshop-material.module.css";
import type { WorkshopMaterialManifest } from "@/lib/workshop-materials";

type Payload = { ok: boolean; status: string; kind?: "production" | "preview"; expiresAt?: string; manifest?: WorkshopMaterialManifest; error?: string };

function remaining(expiresAt: string, now: number) {
  const seconds = Math.max(0, Math.floor((Date.parse(expiresAt) - now) / 1000));
  return { total: seconds, days: Math.floor(seconds / 86400), hours: Math.floor((seconds % 86400) / 3600), minutes: Math.floor((seconds % 3600) / 60), seconds: seconds % 60 };
}

export default function WorkshopMaterialViewer({ shortId }: { shortId: string }) {
  const [payload, setPayload] = useState<Payload>({ ok: true, status: "loading" });
  const [now, setNow] = useState(() => Date.now());
  const countdown = remaining(payload.expiresAt || "", now);
  const effectiveStatus = payload.status === "active" && countdown.total === 0 ? "expired" : payload.status;

  useEffect(() => {
    let cancelled = false;
    fetch(`${window.location.pathname.replace(/\/$/, "")}/data`, { cache: "no-store" })
      .then(async (response) => ({ response, body: await response.json() as Payload }))
      .then(({ body }) => { if (!cancelled) setPayload(body); })
      .catch(() => { if (!cancelled) setPayload({ ok: false, status: "unavailable", error: "Bộ tài liệu đang tạm gián đoạn." }); });
    return () => { cancelled = true; };
  }, [shortId]);

  useEffect(() => {
    if (payload.status !== "active") return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [payload.status]);

  if (effectiveStatus === "loading") return <section className={styles.state}><span className={styles.brand}>THẦY VINH TOÁN</span><h1>Đang mở bộ tài liệu…</h1><p>Vui lòng chờ trong giây lát.</p></section>;
  if (effectiveStatus === "pending") return <section className={styles.state}><span className={styles.brand}>THẦY VINH TOÁN</span><h1>Tài liệu chưa được mở</h1><p>Link sẽ bắt đầu 7 ngày ngay sau khi Tin Zalo của hội thảo được gửi thành công.</p></section>;
  if (["expired", "revoked", "not_found"].includes(effectiveStatus)) return <section className={styles.state}><span className={styles.brand}>THẦY VINH TOÁN</span><h1>Thời gian xem tài liệu đã kết thúc</h1><p>Đăng ký hội thảo tiếp theo để nhận bộ tài liệu mới và được Thầy Vinh đồng hành cùng con.</p><a className={styles.cta} href="https://bimat.thayvinhtoan.vn/">Đăng ký hội thảo tiếp theo</a></section>;
  if (!payload.ok || !payload.manifest) return <section className={styles.state}><span className={styles.brand}>THẦY VINH TOÁN</span><h1>Chưa thể mở tài liệu</h1><p>{payload.error || "Vui lòng thử lại sau."}</p></section>;

  return <div className={styles.shell}>
    <header className={styles.hero}>
      <div><span className={styles.brand}>THẦY VINH TOÁN</span><p className={styles.eyebrow}>{payload.kind === "preview" ? "BẢN XEM TRƯỚC AN TOÀN" : "QUÀ TẶNG DÀNH RIÊNG CHO HỘI THẢO"}</p><h1>{payload.manifest.title}</h1><p>{payload.manifest.subtitle || payload.manifest.description}</p></div>
      <aside className={styles.timer}><span>Thời gian xem còn lại</span><div>{[[countdown.days, "Ngày"], [countdown.hours, "Giờ"], [countdown.minutes, "Phút"], [countdown.seconds, "Giây"]].map(([value, label]) => <b key={String(label)}><strong>{String(value).padStart(2, "0")}</strong><small>{label}</small></b>)}</div></aside>
    </header>
    <nav className={styles.notice}>Link này dành riêng cho phụ huynh của lần tổ chức hiện tại và sẽ tự đóng khi hết thời gian.</nav>
    <div className={styles.sections}>{payload.manifest.sections.map((section, sectionIndex) => <section className={styles.section} key={section.id}><header><span>Phần {sectionIndex + 1}</span><h2>{section.title}</h2><p>{section.description}</p></header><div className={styles.lessons}>{section.lessons.map((lesson, lessonIndex) => <article className={styles.lesson} key={lesson.id}><div className={styles.lessonTitle}><span>{String(lessonIndex + 1).padStart(2, "0")}</span><div><h3>{lesson.title}</h3><p>{lesson.intro}</p></div></div><div className={styles.media}>{lesson.provider === "video" ? <video src={lesson.playbackUrl} controls controlsList="nodownload" poster={lesson.thumbnailUrl || undefined} preload="metadata" /> : lesson.provider === "iframe" ? <iframe src={lesson.playbackUrl} title={lesson.title} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen /> : <a href={lesson.playbackUrl} target="_blank" rel="noreferrer">Mở nội dung bài học</a>}</div></article>)}</div></section>)}</div>
    <footer className={styles.footer}>© Thầy Vinh Toán · Tài liệu chỉ mở trong thời gian giới hạn</footer>
  </div>;
}
