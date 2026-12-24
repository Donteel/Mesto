import { FeedMenuLink } from "@/features/feed/menu-link";
import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { direction, isLocale } from "@/i18n/config";
import { HeaderAccountLinks } from "@/components/layout/header-account-links";
import { AccountMenu } from "@/components/layout/account-menu";
import { ThemeScript } from "@/components/layout/theme-script";
import { SiteHeader } from "@/components/layout/site-header";
import { VisitorCityHeader } from "@/features/locations/visitor-header";
import { InstallBanner } from "@/components/install/install-banner";
import { siteOrigin } from "@/lib/site";
import { teamName } from "@/features/seo/structured-data";
import { GoogleTag } from "@/features/analytics/google-tag";
import { ImpressionTracker } from "@/features/analytics/impression-tracker";
import { PageSideBanners } from "@/features/banners/view";
import {
  readRunningTheme,
  SiteThemeEffects,
  SiteThemeHead,
  SiteThemeMenuItem,
} from "@/features/site-themes/view";
import { SiteFooter } from "@/components/layout/site-footer";
import { NavigationProgress } from "@/components/layout/navigation-progress";
import "@fontsource-variable/rubik";
import "../globals.css";
import "../interface.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const baseMetadata: Metadata = {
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

const siteDescription = {
  ru: "Специалисты в Израиле: фото работ, цены и контакты. Пишите напрямую, без комиссии.",
  he: "בעלי מקצוע בישראל: תמונות של עבודות, מחירים ופרטי קשר. פונים ישירות, בלי עמלה.",
} as const;

// Every page names its author (the Mesto team, linked to the About page)
// and publisher, for search engines and AI assistants.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return baseMetadata;
  return {
    ...baseMetadata,
    description: siteDescription[locale],
    authors: [{ name: teamName[locale], url: `/${locale}/about` }],
    publisher: "Mesto",
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const theme = await readRunningTheme();
  return (
    <html lang={locale} dir={direction(locale)} suppressHydrationWarning>
      <head>
        <ThemeScript />
        <SiteThemeHead running={theme} />
      </head>
      <body className="mesto-interface">
        <GoogleTag />
        <ImpressionTracker />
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
            feedLink={
              <Suspense>
                <FeedMenuLink locale={locale} />
              </Suspense>
            }
            themeItem={<SiteThemeMenuItem running={theme} locale={locale} />}
          />
          <InstallBanner locale={locale} />
          <main className="flex-1">{children}</main>
          <SiteFooter locale={locale} />
        </div>
        <Suspense>
          <PageSideBanners locale={locale} />
        </Suspense>
        <Suspense>
          <NavigationProgress locale={locale} />
        </Suspense>
        <SiteThemeEffects running={theme} />
      </body>
    </html>
  );
}
