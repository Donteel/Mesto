import Link from "next/link";
import "./globals.css";
import { ThemeScript } from "@/components/layout/theme-script";

export default function GlobalNotFound() {
  return (
    <html lang="ru" suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body className="p-10">
        <h1 className="text-2xl font-semibold">
          404 · Страница не найдена · העמוד לא נמצא
        </h1>
        <Link href="/ru" className="mt-6 inline-block underline">
          Mesto
        </Link>
      </body>
    </html>
  );
}
