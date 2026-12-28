import type { Metadata } from "next";
import { Noto_Sans_Thai } from "next/font/google";
import { Suspense } from "react";
import { Providers } from "@/components/providers";
import "./globals.css";

const thai = Noto_Sans_Thai({ variable: "--font-thai", subsets: ["thai", "latin"] });

export const metadata: Metadata = {
  title: "ปฏิทินกิจกรรมงานวิชาการ",
  description: "ระบบจองกิจกรรมและอนุมัติตามหน่วยงาน",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className={`${thai.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        {/* antd creates its style cache with Math.random(), which cannot be prerendered. */}
        <Suspense fallback={null}>
          <Providers>{children}</Providers>
        </Suspense>
      </body>
    </html>
  );
}
