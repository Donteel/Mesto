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
    icon: [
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
          </footer>
        </div>
      </body>
    </html>
  );
}
