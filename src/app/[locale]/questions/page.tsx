import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { siteOrigin } from "@/lib/site";
import { hiddenFromSearch, publicMetadata } from "@/features/seo/metadata";
import { listStructuredData } from "@/features/seo/structured-data";
import { JsonLd } from "@/components/seo/json-ld";
import {
  readQuestionList,
  readQuestionLabels,
} from "@/features/questions/data";
import {
  questionListDescription,
  questionMessages,
} from "@/features/questions/messages";
import {
  QUESTIONS_PAGE_SIZE,
  SECTIONS,
  questionFilters,
  type QuestionFilters,
} from "@/features/questions/schema";
import type { SearchParams } from "@/features/catalog/schema";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParams>;
};

function listHref(locale: string, filters: QuestionFilters, page = 1) {
  const query = new URLSearchParams();
  if (filters.q) query.set("q", filters.q);
  if (filters.section) query.set("section", filters.section);
  if (page > 1) query.set("page", String(page));
  return `/${locale}/questions${query.size ? `?${query}` : ""}`;
}

export async function generateMetadata({
  params,
  searchParams,
}: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = questionMessages[locale];
  const parsed = questionFilters.safeParse(await searchParams);
  const filtered = !parsed.success || parsed.data.q || parsed.data.page > 1;
  const section = parsed.success ? parsed.data.section : "";
  const base = publicMetadata(
    siteOrigin(),
    locale,
    section ? `/questions?section=${section}` : "/questions",
    `${t.title}${section ? `: ${t.sections[section]}` : ""} · Mesto`,
    questionListDescription(locale, section),
  );
  return filtered ? hiddenFromSearch(base) : base;
}

export default async function QuestionsPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = questionMessages[locale];
  const parsed = questionFilters.safeParse(await searchParams);
  const filters = parsed.success
    ? parsed.data
    : { q: "", section: "" as const, page: 1 };
  const [{ rows, count }, labels] = await Promise.all([
    readQuestionList(locale, filters),
    readQuestionLabels(locale),
  ]);
  const cityName = (code: string | null) =>
    labels.cities.find((city) => city.code === code)?.label ?? null;
  const pages = Math.max(1, Math.ceil(count / QUESTIONS_PAGE_SIZE));
  return (
    <section className="mx-auto max-w-6xl space-y-6 py-10 sm:py-14">
      {!filters.q && filters.page === 1 && (
        <JsonLd
          data={listStructuredData(siteOrigin(), locale, {
            path: filters.section
              ? `/questions?section=${filters.section}`
              : "/questions",
            name: filters.section
              ? `${t.title}: ${t.sections[filters.section]}`
              : t.title,
            description: questionListDescription(locale, filters.section),
            items: rows.map((row) => ({
              name: row.title,
              path: `/${locale}/questions/${row.slug}`,
            })),
          })}
        />
      )}
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div className="max-w-2xl space-y-3">
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            {t.title}
            {filters.section && `: ${t.sections[filters.section]}`}
          </h1>
          <p className="text-foreground/70">{t.intro}</p>
        </div>
        <Link
          href={`/${locale}/questions/ask`}
          className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 font-medium text-primary-foreground"
        >
          + {t.ask}
        </Link>
      </header>
      <form
        method="get"
        action={`/${locale}/questions`}
        role="search"
        className="flex gap-2 rounded-2xl border border-border bg-surface p-1.5"
      >
        {filters.section && (
          <input type="hidden" name="section" value={filters.section} />
        )}
        <label className="sr-only" htmlFor="question-search">
          {t.search}
        </label>
        <input
          id="question-search"
          name="q"
          type="search"
          dir="auto"
          maxLength={120}
          defaultValue={filters.q}
          placeholder={t.searchPlaceholder}
          className="min-w-0 flex-1 bg-transparent px-3 text-base outline-none"
        />
        <button
          type="submit"
          className="min-h-11 rounded-xl bg-primary px-5 font-medium text-primary-foreground"
        >
          {t.find}
        </button>
      </form>
      <nav aria-label={t.title} className="flex flex-wrap gap-2">
        {(["", ...SECTIONS] as const).map((section) => (
          <Link
            key={section || "all"}
            href={listHref(locale, { ...filters, section, page: 1 })}
            aria-current={filters.section === section ? "page" : undefined}
            className="rounded-full border border-border bg-surface px-4 py-1.5 text-sm aria-[current=page]:border-foreground aria-[current=page]:bg-foreground aria-[current=page]:text-background"
          >
            {section ? t.sections[section] : t.all}
          </Link>
        ))}
      </nav>
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div>
          {rows.length === 0 ? (
            <div className="rounded-2xl border border-border bg-surface p-8">
              <h2 className="text-xl font-medium">{t.empty}</h2>
              <p className="mt-3 text-foreground/70">{t.emptyHint}</p>
            </div>
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
              {rows.map((row) => {
                const city = cityName(row.city_code);
                return (
                  <li key={row.id}>
                    <Link
                      href={`/${locale}/questions/${row.slug}`}
                      className="block px-5 py-4 transition-colors hover:bg-primary/5 sm:px-6"
                    >
                      <h2
                        dir="auto"
                        className="text-lg font-semibold leading-snug"
                      >
                        {row.title}
                      </h2>
                      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-foreground/65">
                        <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-primary">
                          {t.sections[row.section as keyof typeof t.sections] ??
                            t.sections.other}
                        </span>
                        {city && <span>{city}</span>}
                        <span>
                          {row.answer_count
                            ? t.answers(row.answer_count)
                            : t.noAnswers}
                        </span>
                        {row.has_team_answer && (
                          <span className="text-xs font-semibold text-primary">
                            ✓ {t.teamName}
                          </span>
                        )}
                      </p>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          {pages > 1 && (
            <nav
              aria-label={t.page}
              className="mt-6 flex items-center justify-center gap-5 text-sm"
            >
              {filters.page > 1 && (
                <Link
                  href={listHref(locale, filters, filters.page - 1)}
                  className="underline"
                >
                  {t.previous}
                </Link>
              )}
              <span>
                {t.page} {filters.page} / {pages}
              </span>
              {filters.page < pages && (
                <Link
                  href={listHref(locale, filters, filters.page + 1)}
                  className="underline"
                >
                  {t.next}
                </Link>
              )}
            </nav>
          )}
        </div>
        <aside className="h-fit space-y-3 rounded-2xl border border-border bg-surface p-6">
          <h2 className="text-lg font-semibold">{t.notFound}</h2>
          <p className="text-sm text-foreground/70">{t.notFoundHint}</p>
          <Link
            href={`/${locale}/questions/ask`}
            className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 font-medium text-primary-foreground"
          >
            {t.ask}
          </Link>
          <Link
            href={`/${locale}/questions/rules`}
            className="block text-sm text-foreground/70 underline"
          >
            {t.rules}
          </Link>
        </aside>
      </div>
    </section>
  );
}
