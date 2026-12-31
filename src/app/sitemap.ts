import type { MetadataRoute } from "next";
import { publicClient } from "@/lib/supabase/public";
import { siteOrigin } from "@/lib/site";
import { localizedAlternates } from "@/features/seo/metadata";
import { pageUpdated, staticPaths } from "@/features/seo/sitemap-pages";
import { localPagePaths } from "@/features/local-pages/data";
import { articleList, articlePath } from "@/features/articles/content";
import { groupOfCategory, OTHER_GROUP } from "@/features/services/groups";
import { SECTIONS } from "@/features/questions/schema";
import { feedEnabled, readFeed } from "@/features/feed/data";
import {
  decodeFeedCursor,
  indexablePost,
  postPath,
  type FeedCursor,
} from "@/features/feed/schema";

export const dynamic = "force-dynamic";

// 3,000 newest posts; far below the 50,000 addresses one sitemap may hold.
const MAX_FEED_PAGES = 100;
const locales = ["ru", "he"] as const;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = siteOrigin();
  const entries: MetadataRoute.Sitemap = [];
  const addPage = (path: string, lastModified?: Date) => {
    const { languages } = localizedAlternates(origin, "ru", path);
    for (const locale of locales)
      entries.push({
        url: languages[locale],
        ...(lastModified ? { lastModified } : {}),
        alternates: { languages },
      });
  };
  // Public pages that do not come from the database, in both languages.
  for (const path of staticPaths) {
    const updated = pageUpdated[path];
    addPage(path, updated ? new Date(updated) : undefined);
  }
  // Articles: nothing on the site links to them, so search engines find them
  // here. The empty section stays out until the first article.
  const articles = articleList();
  if (articles.length) addPage("/articles");
  for (const article of articles)
    addPage(articlePath(article.slug), new Date(article.updated));
  // Landing pages "category" and "category + place" that have masters
  // (city and zone pages need two, see placeIndexed).
  const localPaths = await localPagePaths();
  for (const path of localPaths) addPage(path);
  // The section "Other services" exists while some category falls into it.
  if (
    localPaths.some(
      (path) => groupOfCategory(path.split("/")[2]) === OTHER_GROUP.slug,
    )
  )
    addPage(`/services/${OTHER_GROUP.slug}`);
  const client = publicClient();
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await client
      .from("published_profiles")
      .select("slug,published_at")
      .order("slug")
      .range(offset, offset + 99);
    if (error) throw new Error("Unable to generate sitemap");
    for (const profile of data ?? [])
      addPage(`/p/${profile.slug}`, new Date(profile.published_at));
    if (!data || data.length < 100) break;
  }
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await client
      .from("published_news")
      .select("id,updated_at")
      .order("id")
      .range(offset, offset + 99);
    if (error) throw new Error("Unable to generate news sitemap");
    for (const post of data ?? [])
      addPage(`/news/${post.id}`, new Date(post.updated_at));
    if (!data || data.length < 100) break;
  }
  // Posts of masters that may appear in search. A post lives in one language.
  if (feedEnabled()) {
    let after: FeedCursor | null = null;
    for (let page = 0; page < MAX_FEED_PAGES; page++) {
      const feed = await readFeed(client, { kind: null, after, size: 30 });
      for (const post of feed.posts)
        if (indexablePost(post))
          entries.push({
            url: `${origin}${postPath(post.lang, post.profileSlug, post.code)}`,
            lastModified: new Date(post.editedAt ?? post.publishedAt),
          });
      after = decodeFeedCursor(feed.next);
      if (!after || feed.posts.length < 30) break;
    }
  }
  const questions: {
    slug: string;
    locale: string;
    topic: string | null;
    section: string;
    updated_at: string;
    answered: boolean;
  }[] = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await client
      .from("qa_questions")
      .select("slug,locale,topic,section,updated_at,answer_count")
      .order("slug")
      .range(offset, offset + 99);
    if (error) throw new Error("Unable to generate question sitemap");
    for (const row of data ?? [])
      questions.push({ ...row, answered: row.answer_count > 0 });
    if (!data || data.length < 100) break;
  }
  // Sections of the questions list, once a question there has an answer in
  // both languages (the two pages name each other in hreflang).
  for (const section of SECTIONS)
    if (
      locales.every((locale) =>
        questions.some(
          (row) =>
            row.section === section && row.locale === locale && row.answered,
        ),
      )
    )
      addPage(`/questions?section=${section}`);
  for (const question of questions) {
    // Only answered questions are indexable (the page is noindex until then).
    if (!question.answered) continue;
    const languages: Record<string, string> = {
      [question.locale]: `${origin}/${question.locale}/questions/${question.slug}`,
    };
    const pair = question.topic
      ? questions.find(
          (row) =>
            row.topic === question.topic &&
            row.locale !== question.locale &&
            row.answered,
        )
      : undefined;
    if (pair)
      languages[pair.locale] =
        `${origin}/${pair.locale}/questions/${pair.slug}`;
    languages["x-default"] = languages.ru ?? languages[question.locale];
    entries.push({
      url: languages[question.locale],
      lastModified: new Date(question.updated_at),
      alternates: { languages },
    });
  }
  return entries;
}
