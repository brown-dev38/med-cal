import type { Metadata } from "next";
import { Bai_Jamjuree, Roboto } from "next/font/google";
import { Suspense } from "react";
import { Providers } from "@/components/providers";
import "./globals.css";

// Roboto has no Thai letters, so Thai text falls through to Bai Jamjuree. Roboto's automatic
// fallback is off because it would come between the two.
const latin = Roboto({ variable: "--font-latin", subsets: ["latin"], adjustFontFallback: false });
const thai = Bai_Jamjuree({
  variable: "--font-thai",
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "MedCal ระบบปฏิทินกิจกรรม",
  description: "ระบบปฏิทินกิจกรรม",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className={`${latin.variable} ${thai.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        {/* antd creates its style cache with Math.random(), which cannot be prerendered. */}
        <Suspense fallback={null}>
          <Providers>{children}</Providers>
        </Suspense>
      </body>
    </html>
  );
}
