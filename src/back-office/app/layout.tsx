import { Suspense, type ReactNode } from "react";
import { FONT_VARIABLES } from "@/components/fonts";
import "@/components/globals.css";
import { BackOfficeNav } from "../nav";
import { RunningOn } from "../running-on";

export const metadata = { title: "Back office" };

export default function BackOfficeLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" dir="ltr" className={FONT_VARIABLES}>
      <body className="min-h-svh">
        <header className="flex flex-wrap items-center justify-between border-b border-border">
          <BackOfficeNav />
          <Suspense>
            <RunningOn />
          </Suspense>
        </header>
        {children}
      </body>
    </html>
  );
}
