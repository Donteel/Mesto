import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { readPublishedNews } from "@/features/news/data";
import { newsMessages } from "@/features/news/messages";
import { newsIdSchema } from "@/features/news/schema";
import { NewsArticle, newsImageUrl } from "@/features/news/article";
import { newsImageIds } from "@/features/news/document";
import { siteOrigin } from "@/lib/site";
import { publicMetadata } from "@/features/seo/metadata";
import { searchTitle } from "@/features/seo/title";
import { summary } from "@/features/profiles/presentation";
import { JsonLd } from "@/components/seo/json-ld";
import { TeamByline } from "@/components/seo/team-byline";
import { newsStructuredData } from "@/features/seo/structured-data";

type Props = { params: Promise<{ locale: string; id: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  if (!isLocale(locale) || !newsIdSchema.safeParse(id).success) notFound();
  const post = await readPublishedNews(id, locale);
  if (!post) notFound();
  const base = publicMetadata(
    siteOrigin(),
    locale,
    `/news/${id}`,
    post.title + " · Mesto",
    summary(post.body),
  );
  return {
    ...base,
    title: searchTitle(`${post.title} · Mesto`, post.title),
    openGraph: {
      ...base.openGraph,
      type: "article",
      title: post.title,
      publishedTime: post.published_at,
      modifiedTime: post.updated_at,
      authors: [`${siteOrigin()}/${locale}/about`],
    },
  };
}
export default async function NewsDetail({ params }: Props) {
  const { locale, id } = await params;
  if (!isLocale(locale) || !newsIdSchema.safeParse(id).success) notFound();
  const post = await readPublishedNews(id, locale);
  if (!post) notFound();
  const t = newsMessages[locale];
  return (
    <div className="mx-auto max-w-3xl space-y-8 py-10 sm:py-16">
      <Link
        href={`/${locale}/news`}
        className="inline-flex min-h-11 items-center text-sm text-primary underline underline-offset-4"
      >
        {t.back}
      </Link>
      <JsonLd
        data={newsStructuredData(siteOrigin(), locale, {
          id,
          title: post.title,
          description: summary(post.body),
          published_at: post.published_at,
          updated_at: post.updated_at,
          images: newsImageIds(post.document).map(
            (image) => `${siteOrigin()}${newsImageUrl(image)}`,
          ),
        })}
      />
      <article className="space-y-6">
        <TeamByline
          locale={locale}
          published={post.published_at}
          updated={post.updated_at}
        />
        <h1
          dir="auto"
          className="wrap-anywhere text-3xl font-semibold leading-tight tracking-tight sm:text-5xl"
        >
          {post.title || t.draft}
        </h1>
        <div dir={locale === "he" ? "rtl" : "ltr"}>
          <NewsArticle
            document={post.document}
            body={post.body}
            title={post.title}
            locale={locale}
          />
        </div>
      </article>
    </div>
  );
}
