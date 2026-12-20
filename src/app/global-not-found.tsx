import "@fontsource-variable/rubik";
import "./globals.css";
import "./interface.css";
import type { Metadata } from "next";
import { ThemeScript } from "@/components/layout/theme-script";
import { LostPage, lostLocale } from "@/features/lost/page";

export const metadata: Metadata = { title: "404 · Mesto" };

export default async function GlobalNotFound() {
  const locale = await lostLocale();
  return (
    <html
      lang={locale}
      dir={locale === "he" ? "rtl" : "ltr"}
      suppressHydrationWarning
    >
      <head>
        <ThemeScript />
      </head>
      <body className="mesto-interface">
        <main className="mx-auto max-w-7xl px-4 sm:px-8">
          <LostPage locale={locale} />
        </main>
      </body>
    </html>
  );
}
