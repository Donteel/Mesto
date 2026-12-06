import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { direction, isLocale } from "@/i18n/config";
import { dictionaries } from "@/i18n/dictionaries";
import { HeaderAccountLinks } from "@/components/layout/header-account-links";
import { AccountMenu } from "@/components/layout/account-menu";
import { ThemeScript } from "@/components/layout/theme-script";
import { SiteHeader } from "@/components/layout/site-header";
import { VisitorCityHeader } from "@/features/locations/visitor-header";
import { InstallBanner } from "@/components/install/install-banner";
import { siteOrigin } from "@/lib/site";
import { GoogleTag } from "@/features/analytics/google-tag";
import { legalLabels } from "@/features/legal/content";
import "../globals.css";
import "../interface.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin()),
  title: "Mesto",
  description: "Специалисты в Израиле · אנשי מקצוע בישראל",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Mesto", statusBarStyle: "default" },
  icons: {
    // Google Search shows a favicon only if it is square and a multiple of
    // 48px; /favicon.ico at the root is the crawler's fallback.
    icon: [
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48" },
      { url: "/icons/favicon-48.png?v=2", sizes: "48x48", type: "image/png" },
      { url: "/icons/favicon-96.png?v=2", sizes: "96x96", type: "image/png" },
      { url: "/icons/icon-192.png?v=2", sizes: "192x192", type: "image/png" },
      { url: "/icons/favicon-32.png?v=2", sizes: "32x32", type: "image/png" },
      {
        url: "/icons/favicon-light.svg?v=2",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
    apple: [
      {
        url: "/icons/apple-touch-icon.png?v=2",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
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
      <body className="mesto-interface">
        <GoogleTag />
        <div className="mx-auto flex min-h-dvh max-w-7xl flex-col px-4 sm:px-8">
          <SiteHeader
            locale={locale}
            city={
              <Suspense>
                <VisitorCityHeader locale={locale} />
              </Suspense>
            }
            account={
              <Suspense>
                <HeaderAccountLinks locale={locale} />
              </Suspense>
            }
            accountMenu={
              <Suspense>
                <AccountMenu locale={locale} />
              </Suspense>
            }
          />
          <InstallBanner locale={locale} />
          <main className="flex-1">{children}</main>
          <footer className="site-footer flex flex-wrap items-center justify-between gap-4 border-t border-border py-8 text-sm text-foreground/70">
            <span
              className="text-xl font-bold tracking-tight text-[var(--brand-ink)]"
              dir="ltr"
            >
              mesto.
            </span>
            <span>{t.footer}</span>
            <span className="text-xs">{t.footerContext}</span>
            <nav className="flex w-full flex-wrap gap-x-5 gap-y-2 text-xs">
              <a href={`/${locale}/privacy`} className="hover:underline">
                {legalLabels[locale].privacy}
              </a>
              <a href={`/${locale}/terms`} className="hover:underline">
                {legalLabels[locale].terms}
              </a>
            </nav>
          </footer>
        </div>
      </body>
    </html>
  );
}
