import type { Locale } from "@/i18n/config";

/**
 * Articles for people who come from search engines. The section is reached
 * from outside only: no menu, footer or page of the site links to /articles,
 * while the articles themselves link into the site (see docs/articles.md).
 */
export type ArticleText = {
  title: string;
  /** One or two sentences: search snippet, list card and lead paragraph. */
  description: string;
  /** Markup of ./body.tsx: "## heading", "- list", [text](/path). */
  body: string;
};

export type Article = {
  /** Latin address: /ru/articles/<slug> and /he/articles/<slug>. */
  slug: string;
  /** Real dates, YYYY-MM-DD. Change `updated` when the text changes. */
  published: string;
  updated: string;
  /** Category code: the article then leads to the masters of this service. */
  category?: string;
} & Record<Locale, ArticleText>;

export const articles: readonly Article[] = [];

/** Newest first. */
export const articleList = () =>
  [...articles].sort((a, b) => b.published.localeCompare(a.published));

export const findArticle = (slug: string) =>
  articles.find((article) => article.slug === slug) ?? null;

export const articlePath = (slug: string) => `/articles/${slug}`;

export const articleMessages = {
  ru: {
    title: "Статьи",
    metaTitle: "Статьи о ремонте, услугах и мастерах в Израиле | Mesto",
    metaDescription:
      "Полезные статьи Mesto: как выбрать мастера в Израиле, сколько стоят услуги и на что обратить внимание.",
    empty: "Скоро здесь появятся статьи.",
    all: "Все статьи",
    more: "Другие статьи",
    find: "Найти мастера",
    home: "Главная",
    services: "Все услуги",
    questions: "Вопросы и ответы",
  },
  he: {
    title: "מאמרים",
    metaTitle: "מאמרים על שיפוצים, שירותים ובעלי מקצוע בישראל | Mesto",
    metaDescription:
      "מאמרים שימושיים של Mesto: איך בוחרים בעל מקצוע בישראל, כמה עולים שירותים ועל מה כדאי לשים לב.",
    empty: "בקרוב יופיעו כאן מאמרים.",
    all: "כל המאמרים",
    more: "מאמרים נוספים",
    find: "למצוא בעל מקצוע",
    home: "עמוד הבית",
    services: "כל השירותים",
    questions: "שאלות ותשובות",
  },
} satisfies Record<Locale, unknown>;
