import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { siteOrigin } from "@/lib/site";
import { publicMetadata } from "@/features/seo/metadata";
import { landingMessages } from "@/features/landing/messages";
import { MastersLanding } from "@/features/landing/view";
import { authenticated } from "@/features/auth/authenticated";

type Props = { params: Promise<{ locale: string }> };

// Start page for specialists. Shared links show the specialist invite preview.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = landingMessages[locale].master;
  return publicMetadata(
    siteOrigin(),
    locale,
    "/masters",
    t.metaTitle,
    t.metaDescription,
    `join-${locale}.jpg`,
  );
}

export default async function MastersPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <MastersLanding locale={locale} signedIn={await authenticated()} />;
}
