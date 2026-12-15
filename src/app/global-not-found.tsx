import "@fontsource-variable/rubik";
import "./globals.css";
import "./interface.css";
import { ThemeScript } from "@/components/layout/theme-script";
import { LostPage } from "@/features/lost/page";

export default function GlobalNotFound() {
  return (
    <html lang="ru" suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body className="mesto-interface">
        <main className="mx-auto max-w-7xl px-4 sm:px-8">
          <LostPage />
        </main>
      </body>
    </html>
  );
}
