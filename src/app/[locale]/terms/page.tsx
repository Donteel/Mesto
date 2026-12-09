import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { publicMetadata } from "@/features/seo/metadata";
import { siteOrigin } from "@/lib/site";
import { legalDocs } from "@/features/legal/content";
import { LegalPage } from "@/features/legal/page";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const doc = legalDocs.terms[locale];
  return publicMetadata(
    siteOrigin(),
    locale,
    "/terms",
    `${doc.title} · Mesto`,
    doc.intro,
  );
}

export default async function Page({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <LegalPage doc="terms" locale={locale} />;
}
