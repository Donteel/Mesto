import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { publicMetadata } from "@/features/seo/metadata";
import { siteOrigin } from "@/lib/site";
import { aboutCopy } from "@/features/about/content";
import { AboutPage } from "@/features/about/page";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = aboutCopy[locale];
  return publicMetadata(
    siteOrigin(),
    locale,
    "/about",
    t.metaTitle,
    t.metaDescription,
  );
}

export default async function Page({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <AboutPage locale={locale} />;
}
