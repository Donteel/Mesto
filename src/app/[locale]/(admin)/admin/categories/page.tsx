import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { requireAdmin } from "@/features/admin/access";
import { readAdminCategories } from "@/features/admin/categories/data";
import { categoryMessages } from "@/features/admin/categories/messages";
import { categoryFilters } from "@/features/admin/categories/schema";
import { Button } from "@/components/ui/button";
import type { SearchParams } from "@/features/catalog/schema";

export const metadata: Metadata = { title: "Mesto · Categories Admin" };
const PAGE_SIZE = 30;
export default async function CategoriesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { client } = await requireAdmin(locale);
  const parsed = categoryFilters.safeParse(await searchParams);
  const filters = parsed.success
    ? parsed.data
    : { q: "", status: "all", page: 1 };
  const t = categoryMessages[locale];
  const rows = parsed.success ? await readAdminCategories(client, locale) : [];
  const query = filters.q.toLocaleLowerCase();
  const matches = rows.filter(
    (row) =>
      (filters.status === "all" ||
        row.active === (filters.status === "active")) &&
      `${row.code} ${row.name_ru} ${row.name_he}`
        .toLocaleLowerCase()
        .includes(query),
  );
  const visible = matches.slice(
    (filters.page - 1) * PAGE_SIZE,
    filters.page * PAGE_SIZE,
  );
  const href = (page: number) =>
    `/${locale}/admin/categories?${new URLSearchParams({ q: filters.q, status: filters.status, page: String(page) })}`;
  return (
    <section className="space-y-6 py-8 sm:py-12">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">{t.title}</h1>
          <p className="mt-3 text-sm text-foreground/70">{t.hint}</p>
        </div>
        <Button asChild>
          <Link href={`/${locale}/admin/categories/new`}>{t.create}</Link>
        </Button>
      </header>
      <form
        method="get"
        action={`/${locale}/admin/categories`}
        className="grid gap-4 rounded-2xl border border-border bg-surface p-5 sm:grid-cols-3"
      >
        <label className="min-w-0 text-sm">
          {t.search}
          <input
            name="q"
            type="search"
            dir="auto"
            maxLength={120}
            defaultValue={filters.q}
            className="mt-2 w-full rounded-xl border border-border p-3"
          />
        </label>
        <label className="min-w-0 text-sm">
          {t.status}
          <select
            name="status"
            defaultValue={filters.status}
            className="mt-2 w-full rounded-xl border border-border p-3"
          >
            <option value="all">{t.all}</option>
            <option value="active">{t.active}</option>
            <option value="inactive">{t.inactive}</option>
          </select>
        </label>
        <div className="flex items-end gap-4">
          <Button type="submit">{t.find}</Button>
          <Link
            href={`/${locale}/admin/categories`}
            className="py-2 text-sm underline"
          >
            {t.reset}
          </Link>
        </div>
      </form>
      {!parsed.success ? (
        <p role="alert">{t.invalidFilters}</p>
      ) : (
        <>
          <p className="text-sm text-foreground/70">
            {t.count}: {matches.length}
          </p>
          {visible.length === 0 ? (
            <p className="rounded-2xl border border-border p-6">{t.empty}</p>
          ) : (
            <ul className="divide-y divide-border rounded-2xl border border-border bg-surface">
              {visible.map((row) => (
                <li
                  key={row.code}
                  className="flex flex-wrap items-center justify-between gap-4 p-5"
                >
                  <div className="min-w-0 flex-1">
                    <Link
                      dir="auto"
                      href={`/${locale}/admin/categories/${row.code}/edit`}
                      className="block wrap-anywhere font-medium hover:text-primary"
                    >
                      {locale === "ru" ? row.name_ru : row.name_he}
                    </Link>
                    <p
                      dir="auto"
                      className="mt-1 wrap-anywhere text-sm text-foreground/70"
                    >
                      {locale === "ru" ? row.name_he : row.name_ru}
                    </p>
                    <p
                      dir="ltr"
                      className="mt-2 wrap-anywhere text-xs text-foreground/60"
                    >
                      {row.code}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs ${row.active ? "bg-primary/10 text-primary" : "bg-foreground/10 text-foreground/70"}`}
                  >
                    {row.active ? t.active : t.inactive}
                  </span>
                  <Link
                    href={`/${locale}/admin/categories/${row.code}/edit`}
                    className="py-2 text-sm underline"
                  >
                    {t.open}
                    <span className="sr-only">
                      : {locale === "ru" ? row.name_ru : row.name_he}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {(matches.length > PAGE_SIZE || filters.page > 1) && (
            <nav
              aria-label={t.pagination}
              className="flex flex-wrap justify-center gap-5 text-sm"
            >
              {filters.page > 1 && (
                <Link href={href(filters.page - 1)} className="underline">
                  {t.previous}
                </Link>
              )}
              <span>
                {t.page} {filters.page} /{" "}
                {Math.max(1, Math.ceil(matches.length / PAGE_SIZE))}
              </span>
              {filters.page * PAGE_SIZE < matches.length && (
                <Link href={href(filters.page + 1)} className="underline">
                  {t.next}
                </Link>
              )}
            </nav>
          )}
        </>
      )}
    </section>
  );
}
