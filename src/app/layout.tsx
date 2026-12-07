// #85, look E; IF-32
import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import { WORDS } from "@/authored/interface-words";
import "./globals.css";

const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"] });

export const metadata: Metadata = { title: WORDS["app.title"] };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={manrope.variable}>
      <body className="min-h-svh">{children}</body>
    </html>
  );
}
