import type { ReactNode } from "react";
import { FONT_VARIABLES } from "@/components/fonts";
import "@/components/globals.css";
import { BackOfficeNav } from "../nav";

export const metadata = { title: "Back office" };

export default function BackOfficeLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" dir="ltr" className={FONT_VARIABLES}>
      <body className="min-h-svh">
        <BackOfficeNav />
        {children}
      </body>
    </html>
  );
}
