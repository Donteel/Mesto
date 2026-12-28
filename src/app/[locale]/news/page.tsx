import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { readNewsPage } from "@/features/news/data";
import { newsMessages } from "@/features/news/messages";
import { newsPageSchema } from "@/features/news/schema";
import { NewsDate, NewsPagination } from "@/features/news/view";
import { siteOrigin } from "@/lib/site";
import { publicMetadata } from "@/features/seo/metadata";
import { listStructuredData } from "@/features/seo/structured-data";
import { JsonLd } from "@/components/seo/json-ld";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
};
export async function generateMetadata({
  params,
  searchParams,
}: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const page = newsPageSchema.safeParse((await searchParams).page);
  if (!page.success) notFound();
  return publicMetadata(
    siteOrigin(),
    locale,
    `/news${page.data > 1 ? `?page=${page.data}` : ""}`,
    page.data > 1
      ? `${newsMessages[locale].title} — ${locale === "ru" ? "страница" : "עמוד"} ${page.data} · Mesto`
      : newsMessages[locale].metaTitle,
    newsMessages[locale].metaDescription,
  );
}
export default async function NewsPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const parsed = newsPageSchema.safeParse((await searchParams).page);
  if (!parsed.success) notFound();
  const page = parsed.data;
  const { rows, count } = await readNewsPage(page, locale);
  const t = newsMessages[locale];
  if (page > 1 && rows.length === 0) notFound();
  return (
    <section className="mx-auto max-w-3xl space-y-10 py-10 sm:py-16">
      {page === 1 && (
        <JsonLd
          data={listStructuredData(siteOrigin(), locale, {
            path: "/news",
            name: t.title,
            description: t.intro,
            items: rows.map((post) => ({
              name: post.title,
              path: `/${locale}/news/${post.id}`,
            })),
          })}
        />
      )}
      <header className="space-y-3">
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
          {t.title}
        </h1>
        <p className="text-foreground/70">{t.intro}</p>
      </header>
      {rows.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface p-8">
          <h2 className="text-xl font-medium">{t.empty}</h2>
          <p className="mt-3 text-foreground/70">{t.emptyHint}</p>
        </div>
      ) : (
        <div className="space-y-5">
          {rows.map((post) => (
            <article
              key={post.id}
              className="space-y-4 rounded-2xl border border-border bg-surface p-6 sm:p-8"
            >
              <NewsDate value={post.published_at} locale={locale} />
              <h2
                dir="auto"
                className="wrap-anywhere text-2xl font-semibold leading-snug"
              >
                <Link
                  className="hover:text-primary"
                  href={`/${locale}/news/${post.id}`}
                >
                  {post.title || t.draft}
                </Link>
              </h2>
              <p
                dir="auto"
                className="wrap-anywhere whitespace-pre-wrap leading-relaxed text-foreground/75"
              >
                {Array.from(post.body).slice(0, 240).join("")}
                {Array.from(post.body).length > 240 ? "…" : ""}
              </p>
              <Link
                className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline underline-offset-4"
                href={`/${locale}/news/${post.id}`}
              >
                {t.read}
                <span className="sr-only">: {post.title || t.draft}</span>
              </Link>
            </article>
          ))}
        </div>
      )}
      <NewsPagination
        locale={locale}
        page={page}
        count={count}
        basePath={`/${locale}/news`}
      />
    </section>
  );
}
