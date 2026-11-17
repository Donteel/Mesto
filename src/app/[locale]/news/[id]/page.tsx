import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { readPublishedNews } from "@/features/news/data";
import { newsMessages } from "@/features/news/messages";
import { newsIdSchema } from "@/features/news/schema";
import { NewsDate } from "@/features/news/view";
import { siteOrigin } from "@/lib/site";

type Props = { params: Promise<{ locale: string; id: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  if (!isLocale(locale) || !newsIdSchema.safeParse(id).success) notFound();
  const post = await readPublishedNews(id, locale);
  if (!post) notFound();
  return {
    title: post.title + " · Mesto",
    description: Array.from(post.body).slice(0, 160).join(""),
    alternates: {
      canonical: siteOrigin() + `/${locale}/news/${id}`,
      languages: {
        ru: siteOrigin() + `/ru/news/${id}`,
        he: siteOrigin() + `/he/news/${id}`,
      },
    },
    openGraph: {
      type: "article",
      title: post.title,
      publishedTime: post.published_at,
      modifiedTime: post.updated_at,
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
      <article className="space-y-6">
        <NewsDate value={post.published_at} locale={locale} />
        <h1
          dir="auto"
          className="wrap-anywhere text-3xl font-semibold leading-tight tracking-tight sm:text-5xl"
        >
          {post.title || t.draft}
        </h1>
        <div
          dir="auto"
          className="wrap-anywhere whitespace-pre-wrap text-lg leading-relaxed text-foreground/85"
        >
          {post.body}
        </div>
      </article>
    </div>
  );
}
