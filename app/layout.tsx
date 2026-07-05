import type { Metadata } from 'next';
import { Kanit } from "next/font/google";
import './globals.css';

const kanit = Kanit({
    subsets: ["latin", "thai"],
    weight: ["100", "200", "300", "400", "500", "600", "700", "800", "900"],
});

export const metadata: Metadata = {
  title: 'Runner Tracker - บันทึกการวิ่งของคุณ',
  description: 'แอปพลิเคชันบันทึกและติดตามการวิ่ง สร้างด้วย Next.js และ Supabase',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th">
      <body
        suppressHydrationWarning
        className={`${kanit.className} antialiased min-h-screen bg-slate-50 flex flex-col text-slate-900 `}
      >
        {children}
      </body>
    </html>
  );
}
