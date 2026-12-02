import type { Metadata } from "next";
import { Be_Vietnam_Pro, Fraunces, Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "./tv-ui.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Thầy Vinh UI system (02/12/2026): UI sans with Vietnamese diacritics designed in, serif for headings/wordmark.
const uiSans = Be_Vietnam_Pro({
  variable: "--font-tv-ui",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500"],
  display: "swap",
});

const displaySerif = Fraunces({
  variable: "--font-tv-display",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://thayvinhtoan.vn/hoc/"),
  title: "Kho học miễn phí | Thầy Vinh Toán",
  description: "Tạo tài khoản miễn phí để xem ngay video, tài liệu quà tặng và lưu tiến độ học Toán.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={`tv-ui ${geistSans.variable} ${geistMono.variable} ${uiSans.variable} ${displaySerif.variable}`} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
