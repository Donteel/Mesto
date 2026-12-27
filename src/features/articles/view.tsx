import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { siteOrigin } from "@/lib/site";
import { Button } from "@/components/ui/button";
import { JsonLd } from "@/components/seo/json-ld";
import { TeamByline } from "@/components/seo/team-byline";
import { articleStructuredData } from "@/features/seo/structured-data";
import { localHref, readLocalIndex } from "@/features/local-pages/data";
import { localMessages } from "@/features/local-pages/messages";
import { ArticleBody } from "./body";
import {
  articleList,
  articleMessages,
  articlePath,
  type Article,
} from "./content";

/** Masters of the article's service, or the whole catalog when there are none. */
async function mastersLink(locale: Locale, category?: string) {
  const catalog = {
    href: `/${locale}?view=catalog#catalog`,
    label: articleMessages[locale].find,
  };
  if (!category) return catalog;
  try {
    const index = await readLocalIndex(locale);
    const name = index.categoryName(category);
    if (!name || !index.pages.has(category)) return catalog;
    return {
      href: localHref(locale, category),
      label: localMessages[locale].heading(name, null),
    };
  } catch {
    return catalog;
  }
}

/** The way from an article into the site. */
async function SiteLinks({
  locale,
  category,
}: {
  locale: Locale;
  category?: string;
}) {
  const t = articleMessages[locale];
  const masters = await mastersLink(locale, category);
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-border pt-8">
      <Button asChild size="lg">
        <Link href={masters.href}>{masters.label}</Link>
      </Button>
      {(
        [
          ["", t.home],
          ["/services", t.services],
          ["/questions", t.questions],
        ] as const
      ).map(([path, label]) => (
        <Link
          key={path}
          href={`/${locale}${path}`}
          className="inline-flex min-h-11 items-center text-primary underline underline-offset-4"
        >
          {label}
        </Link>
      ))}
    </div>
  );
}

function ArticleCards({
  locale,
  items,
  heading: Heading,
}: {
  locale: Locale;
  items: readonly Article[];
  heading: "h2" | "h3";
}) {
  return (
    <ul className="space-y-4">
      {items.map((article) => (
        <li key={article.slug}>
          <Link
            href={`/${locale}${articlePath(article.slug)}`}
            className="block space-y-2 rounded-2xl border border-border bg-surface p-5 hover:bg-muted sm:p-6"
          >
            <Heading className="text-xl font-semibold leading-snug">
              {article[locale].title}
            </Heading>
            <p className="leading-relaxed text-foreground/75">
              {article[locale].description}
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function ArticleListPage({ locale }: { locale: Locale }) {
  const t = articleMessages[locale];
  const items = articleList();
  return (
    <div className="mx-auto max-w-3xl space-y-8 py-10 sm:py-16">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        {t.title}
      </h1>
      {items.length ? (
        <ArticleCards locale={locale} items={items} heading="h2" />
      ) : (
        <p className="text-lg text-foreground/75">{t.empty}</p>
      )}
      <SiteLinks locale={locale} />
    </div>
  );
}

export function ArticlePage({
  locale,
  article,
}: {
  locale: Locale;
  article: Article;
}) {
  const t = articleMessages[locale];
  const text = article[locale];
  const others = articleList()
    .filter((other) => other.slug !== article.slug)
    .slice(0, 3);
  return (
    <div className="mx-auto max-w-3xl space-y-8 py-10 sm:py-16">
      <JsonLd
        data={articleStructuredData(siteOrigin(), locale, {
          path: articlePath(article.slug),
          title: text.title,
          description: text.description,
          published: article.published,
          updated: article.updated,
        })}
      />
      <Link
        href={`/${locale}/articles`}
        className="inline-flex min-h-11 items-center text-sm text-primary underline underline-offset-4"
      >
        {t.all}
      </Link>
      <article className="space-y-6">
        <header className="space-y-4">
          <h1 className="wrap-anywhere text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
            {text.title}
          </h1>
          <TeamByline
            locale={locale}
            published={article.published}
            updated={article.updated}
          />
          <p className="text-xl leading-relaxed text-foreground/85">
            {text.description}
          </p>
        </header>
        <ArticleBody locale={locale} text={text.body} />
      </article>
      <SiteLinks locale={locale} category={article.category} />
      {others.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-2xl font-semibold">{t.more}</h2>
          <ArticleCards locale={locale} items={others} heading="h3" />
        </section>
      )}
    </div>
  );
}
