import { PaletteSelect } from "@/components/layout/palette-select";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { direction, isLocale } from "@/i18n/config";
import { dictionaries } from "@/i18n/dictionaries";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { HeaderAccountLinks } from "@/components/layout/header-account-links";
import { ThemeScript } from "@/components/layout/theme-script";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { VisitorCityHeader } from "@/features/locations/visitor-header";
import "../globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "Mesto",
  description: "Специалисты в Израиле · אנשי מקצוע בישראל",
};

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = dictionaries[locale];
  return (
    <html lang={locale} dir={direction(locale)} suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body>
        <div className="mx-auto flex min-h-dvh max-w-7xl flex-col px-4 sm:px-8">
          <header className="site-header z-30 flex flex-wrap items-center justify-between gap-3 py-5 sm:py-6">
            <Link
              href={`/${locale}`}
              className="flex items-center gap-2.5 text-[2rem] font-bold tracking-[-0.06em]"
              aria-label="Mesto"
            >
              <span
                aria-hidden="true"
                className="grid size-8 grid-cols-2 gap-1 rounded-xl bg-primary p-1.5"
              >
                <span className="rounded-t-full bg-[#dce9bb]" />
                <span className="rounded-full bg-[#d89b7a]" />
                <span className="rounded-sm bg-[#aac6b5]" />
                <span className="rounded-t-full bg-[#f5eddb]" />
              </span>
              <span dir="ltr">
                mesto<span className="text-primary">.</span>
              </span>
            </Link>
            <Suspense>
              <VisitorCityHeader locale={locale} />
            </Suspense>
            <nav
              aria-label={t.language}
              className="flex w-full min-w-0 flex-wrap items-center justify-end gap-2 text-xs sm:w-auto sm:text-sm"
            >
              <Suspense>
                <HeaderAccountLinks locale={locale} />
              </Suspense>
              <PaletteSelect locale={locale} />
              <ThemeToggle locale={locale} />
              <Suspense>
                <LanguageSwitcher locale={locale} />
              </Suspense>
            </nav>
          </header>
          <main className="flex-1">{children}</main>
          <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border py-8 text-sm text-foreground/70">
            <span
              className="text-xl font-bold tracking-tight text-primary"
              dir="ltr"
            >
              mesto.
            </span>
            <span>{t.footer}</span>
            <span className="text-xs">{t.footerContext}</span>
          </footer>
        </div>
      </body>
    </html>
  );
}
