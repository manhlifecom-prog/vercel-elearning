import type { Metadata } from "next";
import { Be_Vietnam_Pro, Geist, Geist_Mono, Noto_Serif } from "next/font/google";
import { membershipUrl } from "@/lib/app-origin";
import "./globals.css";
import "./onthi-ai-theme.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const tvaSans = Be_Vietnam_Pro({
  variable: "--font-tva-sans",
  subsets: ["latin", "vietnamese"],
  weight: ["300", "400", "500"],
});

const tvaSerif = Noto_Serif({
  variable: "--font-tva-serif",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  metadataBase: new URL(`${membershipUrl("/")}/`),
  title: "Thầy Vinh AI | Trợ giảng Toán 6–9",
  description: "Hỏi bài Toán 6–9 với Thầy Vinh AI: gợi ý từng bước để con tự hiểu.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={`${geistSans.variable} ${geistMono.variable} ${tvaSans.variable} ${tvaSerif.variable}`}>
      <body>{children}</body>
    </html>
  );
}
