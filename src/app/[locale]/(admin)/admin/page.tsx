import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireAdmin } from "@/features/admin/access";
import { adminFilters, ADMIN_PAGE_SIZE } from "@/features/admin/schema";
import { adminMessages } from "@/features/admin/messages";
import { readModeration } from "@/features/admin/data";
import { ModerationList } from "@/features/admin/moderation-form";
import type { SearchParams } from "@/features/catalog/schema";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Mesto · Admin",
  robots: { index: false, follow: false },
};
export default async function AdminPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  // Complete access verification before any moderation content can stream.
  const { client } = await requireAdmin(locale);
  const query = await searchParams;
  const t = adminMessages[locale];
  const parsed = adminFilters.safeParse(query);
  const filters = parsed.success
    ? parsed.data
    : { q: "", status: "published" as const, page: 1 };
  return (
    <section className="space-y-6 py-10 sm:py-16">
      <Link href={`/${locale}/dashboard`} className="text-sm underline">
        {t.dashboard}
      </Link>
      <h1 className="text-3xl font-semibold">{t.title}</h1>
      <Button asChild variant="outline">
        <Link href={`/${locale}/admin/news`}>
          {locale === "ru" ? "Управление новостями" : "ניהול חדשות"}
        </Link>
      </Button>
      <p className="max-w-3xl text-sm leading-relaxed text-foreground/70">
        {t.hint}
      </p>
      <form
        method="get"
        action={`/${locale}/admin`}
        className="grid gap-4 rounded-xl border border-border bg-surface p-5 sm:grid-cols-3"
      >
        <label className="min-w-0 text-sm">
          {t.search}
          <input
            name="q"
            type="search"
            dir="auto"
            maxLength={120}
            defaultValue={filters.q}
            className="mt-2 w-full rounded-md border border-border p-3"
          />
        </label>
        <label className="min-w-0 text-sm">
          {locale === "ru" ? "Статус" : "מצב"}
          <select
            name="status"
            defaultValue={filters.status}
            className="mt-2 w-full rounded-md border border-border p-3"
          >
            <option value="published">{t.published}</option>
            <option value="blocked">{t.blocked}</option>
          </select>
        </label>
        <div className="flex items-end gap-4">
          <Button type="submit">{t.find}</Button>
          <Link href={`/${locale}/admin`} className="py-2 text-sm underline">
            {t.reset}
          </Link>
        </div>
      </form>
      {!parsed.success ? (
        <p role="alert">{t.invalid}</p>
      ) : (
        <Suspense
          key={JSON.stringify(filters)}
          fallback={<p role="status">{t.pending}</p>}
        >
          <Results locale={locale} client={client} filters={parsed.data} />
        </Suspense>
      )}
    </section>
  );
}

async function Results({
  locale,
  client,
  filters,
}: {
  locale: Locale;
  client: Awaited<ReturnType<typeof requireAdmin>>["client"];
  filters: { q: string; status: "published" | "blocked"; page: number };
}) {
  const t = adminMessages[locale];
  const { rows, count } = await readModeration(client, filters);
  const href = (page: number) =>
    `/${locale}/admin?${new URLSearchParams({ q: filters.q, status: filters.status, page: String(page) })}`;
  return (
    <>
      <p className="text-sm text-foreground/70">
        {t.count}: {count}
      </p>
      <ModerationList locale={locale} rows={rows} />
      {(count > ADMIN_PAGE_SIZE || filters.page > 1) && (
        <nav
          aria-label={t.pagination}
          className="flex flex-wrap items-center justify-center gap-5 text-sm"
        >
          {filters.page > 1 && (
            <Link href={href(filters.page - 1)} className="underline">
              {t.previous}
            </Link>
          )}
          <span>
            {t.page} {filters.page} /{" "}
            {Math.max(1, Math.ceil(count / ADMIN_PAGE_SIZE))}
          </span>
          {filters.page * ADMIN_PAGE_SIZE < count && filters.page < 10000 && (
            <Link href={href(filters.page + 1)} className="underline">
              {t.next}
            </Link>
          )}
        </nav>
      )}
    </>
  );
}
