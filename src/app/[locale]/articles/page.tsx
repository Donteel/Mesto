import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { siteOrigin } from "@/lib/site";
import { publicMetadata } from "@/features/seo/metadata";
import { articleMessages, articles } from "@/features/articles/content";
import { ArticleListPage } from "@/features/articles/view";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = articleMessages[locale];
  return {
    ...publicMetadata(
      siteOrigin(),
      locale,
      "/articles",
      t.metaTitle,
      t.metaDescription,
    ),
    // An empty list is not useful in search; the first article opens it.
    ...(articles.length ? {} : { robots: { index: false, follow: true } }),
  };
}

export default async function Page({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <ArticleListPage locale={locale} />;
}
