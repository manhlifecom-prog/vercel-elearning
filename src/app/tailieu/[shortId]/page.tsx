import type { Metadata } from "next";
import WorkshopMaterialViewer from "./viewer";
import styles from "./workshop-material.module.css";

export const metadata: Metadata = {
  title: "Bộ tài liệu dành cho phụ huynh | Thầy Vinh Toán",
  description: "Bộ tài liệu Khóa Bí mật được mở trong thời gian giới hạn sau hội thảo.",
  robots: { index: false, follow: false, nocache: true },
};

export default async function WorkshopMaterialPage({ params }: { params: Promise<{ shortId: string }> }) {
  const { shortId } = await params;
  return <main className={styles.page}><WorkshopMaterialViewer shortId={shortId} /></main>;
}
