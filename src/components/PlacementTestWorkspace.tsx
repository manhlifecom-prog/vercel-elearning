"use client";

import { useState } from "react";
import styles from "./PlacementTestWorkspace.module.css";

export function PlacementTestWorkspace({ initialGrade }: { initialGrade?: number | null }) {
  const [grade, setGrade] = useState(initialGrade && initialGrade >= 2 && initialGrade <= 12 ? initialGrade : 2);
  const [kind, setKind] = useState("general");
  const [testUrl, setTestUrl] = useState("");
  const selectedUrl = kind === "geometry" ? `https://test.thayvinhtoan.vn/hinh-hoc?lop=${grade}` : `https://test.thayvinhtoan.vn/lop-${grade}`;

  return <main className={`page portal-page ${styles.page}`}>
    <div className="dashboard-head"><div><h1 className="section-title">Bài kiểm tra Toán</h1><p className="section-subtitle">Chọn lớp và làm bài ngay trong khu học của con.</p></div></div>
    <section className={`portal-card ${styles.controls}`}>
      <label>Lớp của con<select value={grade} onChange={event => setGrade(Number(event.target.value))}>{Array.from({ length: 11 }, (_, index) => index + 2).map(value => <option key={value} value={value}>Lớp {value}</option>)}</select></label>
      <label>Bài kiểm tra<select value={kind} onChange={event => setKind(event.target.value)}><option value="general">Tổng hợp · 12 câu · 24 phút</option><option value="geometry">Hình học · 4 câu · 10 phút</option></select></label>
      <button type="button" className="btn" onClick={() => setTestUrl(selectedUrl)}>Mở bài kiểm tra</button>
      <p>Kết quả giúp định hướng ôn tập ban đầu. Phần Hình học có câu trùng với bài tổng hợp.</p>
    </section>
    {testUrl ? <section className={styles.test} aria-label="Bài kiểm tra đang mở"><div className={styles.toolbar}><strong>Bài kiểm tra của con</strong><a href={testUrl} target="_blank" rel="noreferrer">Mở ở tab riêng ↗</a></div><iframe key={testUrl} src={testUrl} title="Bài kiểm tra Toán Thầy Vinh" className={styles.frame} /></section> : <section className="portal-card"><h2>Sẵn sàng làm bài?</h2><p>Chọn bài rồi bấm “Mở bài kiểm tra”. Con sẽ xem câu hỏi, nộp bài và nhận kết quả tại đây.</p></section>}
  </main>;
}
