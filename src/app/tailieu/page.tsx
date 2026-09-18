import type { Metadata } from "next";
import { PERMANENT_PARENT_MATERIAL_MANIFEST } from "@/lib/permanent-parent-material";
import RepeatingSevenDayCountdown from "./repeating-countdown";
import styles from "./[shortId]/workshop-material.module.css";

export const metadata: Metadata = {
  title: "Bộ tài liệu dành cho phụ huynh | Thầy Vinh Toán",
  description: "Bộ tài liệu Toán dành cho phụ huynh đồng hành cùng con, xem không cần đăng nhập và không hết hạn.",
  robots: { index: false, follow: false, nocache: true },
};

export default async function PermanentWorkshopMaterialPage() {
  const manifest = PERMANENT_PARENT_MATERIAL_MANIFEST;

  return <main className={styles.page}>
    <div className={styles.shell}>
      <header className={styles.hero}>
        <div>
          <span className={styles.brand}>THẦY VINH TOÁN</span>
          <p className={styles.eyebrow}>BỘ TÀI LIỆU DÀNH CHO PHỤ HUYNH</p>
          <h1>{manifest.title}</h1>
          <p>{manifest.subtitle || manifest.description}</p>
        </div>
        <RepeatingSevenDayCountdown />
      </header>
      <aside className={styles.notice}>
        <span>Muốn con có lộ trình học Toán phù hợp và được đồng hành sát sao cùng Thầy Vinh?</span>
        <a href="https://thayvinhtoan.vn/mathcoaching">Tìm hiểu Math Coaching</a>
      </aside>
      <div className={styles.sections}>{manifest.sections.map((section, sectionIndex) => <section className={styles.section} key={section.id}>
        <header><span>Phần {sectionIndex + 1}</span><h2>{section.title}</h2><p>{section.description}</p></header>
        <div className={styles.lessons}>{section.lessons.map((lesson, lessonIndex) => <article className={styles.lesson} key={lesson.id}>
          <div className={styles.lessonTitle}><span>{String(lessonIndex + 1).padStart(2, "0")}</span><div><h3>{lesson.title}</h3><p>{lesson.intro}</p></div></div>
          <div className={styles.media}>{lesson.provider === "video" ? <video src={lesson.playbackUrl} controls controlsList="nodownload" poster={lesson.thumbnailUrl || undefined} preload="metadata" /> : lesson.provider === "iframe" ? <iframe src={lesson.playbackUrl} title={lesson.title} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen /> : <a href={lesson.playbackUrl} target="_blank" rel="noreferrer">Mở nội dung bài học</a>}</div>
        </article>)}</div>
      </section>)}</div>
      <footer className={styles.footer}>© Thầy Vinh Toán · Bộ tài liệu dành cho phụ huynh</footer>
    </div>
  </main>;
}
