import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { siteOrigin } from "@/lib/site";
import { publicMetadata } from "@/features/seo/metadata";
import { articlePath, findArticle } from "@/features/articles/content";
import { ArticlePage } from "@/features/articles/view";

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const article = findArticle(slug);
  if (!isLocale(locale) || !article) notFound();
  const text = article[locale];
  const base = publicMetadata(
    siteOrigin(),
    locale,
    articlePath(slug),
    `${text.title} · Mesto`,
    text.description,
  );
  return {
    ...base,
    openGraph: {
      ...base.openGraph,
      type: "article",
      title: text.title,
      publishedTime: article.published,
      modifiedTime: article.updated,
      authors: [`${siteOrigin()}/${locale}/about`],
    },
  };
}

export default async function Page({ params }: Props) {
  const { locale, slug } = await params;
  const article = findArticle(slug);
  if (!isLocale(locale) || !article) notFound();
  return <ArticlePage locale={locale} article={article} />;
}
