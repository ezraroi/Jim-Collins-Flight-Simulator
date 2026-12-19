import { Heebo, Manrope } from "next/font/google";
import "./globals.css";

const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"], adjustFontFallback: false });
const heebo = Heebo({ variable: "--font-heebo", subsets: ["hebrew"] });

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" dir="ltr" className={`${manrope.variable} ${heebo.variable}`}>
      <body className="min-h-svh">{children}</body>
    </html>
  );
}
