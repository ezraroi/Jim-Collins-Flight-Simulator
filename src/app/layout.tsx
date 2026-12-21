import { FONT_VARIABLES } from "@/components/fonts";
import "@/components/globals.css";

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" dir="ltr" className={FONT_VARIABLES}>
      <body className="min-h-svh">{children}</body>
    </html>
  );
}
