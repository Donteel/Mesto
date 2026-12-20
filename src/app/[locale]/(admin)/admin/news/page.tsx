import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { requireStaff } from "@/features/admin/access";
import { staffCan } from "@/features/admin/roles";
import { NewsListModeration } from "@/features/news/list-moderation";
import { readAdminNewsPage } from "@/features/news/data";
import { newsMessages } from "@/features/news/messages";
import { newsPageSchema } from "@/features/news/schema";
import { NewsPagination } from "@/features/news/view";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Mesto · News Admin",
  robots: { index: false, follow: false },
};
export default async function NewsAdmin({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { client, role } = await requireStaff(locale, "news.moderate");
  const canEdit = staffCan(role, "news.edit");
  const parsed = newsPageSchema.safeParse((await searchParams).page);
  if (!parsed.success) notFound();
  const page = parsed.data;
  const { rows, count } = await readAdminNewsPage(client, page, locale);
  const t = newsMessages[locale];
  return (
    <section className="mx-auto max-w-4xl space-y-7 py-10 sm:py-16">
      <Link href={`/${locale}/admin`} className="text-sm underline">
        {t.admin}
      </Link>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">{t.manage}</h1>
        {canEdit && (
          <Button asChild>
            <Link href={`/${locale}/admin/news/new`}>{t.create}</Link>
          </Button>
        )}
      </header>
      <Link
        href={`/${locale}/news`}
        className="inline-block text-sm text-primary underline underline-offset-4"
      >
        {t.publicFeed}
      </Link>
      {rows.length === 0 ? (
        <p className="rounded-2xl border border-border bg-surface p-6">
          {t.noDrafts}
        </p>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
          {rows.map((post) => (
            <li
              key={post.id}
              className="flex flex-wrap items-center justify-between gap-3 p-5"
            >
              <div className="min-w-0 flex-1">
                {canEdit ? (
                  <Link
                    dir="auto"
                    href={`/${locale}/admin/news/${post.id}`}
                    className="block wrap-anywhere font-medium hover:text-primary"
                  >
                    {post.title || t.draft}
                  </Link>
                ) : (
                  <p dir="auto" className="wrap-anywhere font-medium">
                    {post.title || t.draft}
                  </p>
                )}
                <p className="mt-2 text-xs text-foreground/65">
                  {post.published_news ? t.published : t.draft}
                </p>
              </div>
              {canEdit ? (
                <Link
                  href={`/${locale}/admin/news/${post.id}`}
                  className="text-sm text-primary underline"
                >
                  {t.edit}
                  <span className="sr-only">: {post.title || t.draft}</span>
                </Link>
              ) : (
                <NewsListModeration
                  locale={locale}
                  id={post.id}
                  revision={post.revision}
                  published={Boolean(post.published_news)}
                />
              )}
            </li>
          ))}
        </ul>
      )}
      <NewsPagination
        locale={locale}
        page={page}
        count={count}
        basePath={`/${locale}/admin/news`}
      />
    </section>
  );
}
