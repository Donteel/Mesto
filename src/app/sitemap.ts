import type { MetadataRoute } from "next";
import { publicClient } from "@/lib/supabase/public";
import { siteOrigin } from "@/lib/site";
import { localizedAlternates } from "@/features/seo/metadata";
import { serviceGroups } from "@/features/services/groups";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = siteOrigin();
  const entries: MetadataRoute.Sitemap = (["ru", "he"] as const).map(
    (locale) => ({
      url: `${origin}/${locale}`,
      alternates: { languages: localizedAlternates(origin, locale).languages },
    }),
  );
  for (const path of [
    "/services",
    ...serviceGroups.map((group) => `/services/${group.slug}`),
  ])
    for (const locale of ["ru", "he"] as const)
      entries.push({
        url: `${origin}/${locale}${path}`,
        alternates: {
          languages: localizedAlternates(origin, locale, path).languages,
        },
      });
  const client = publicClient();
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await client
      .from("published_profiles")
      .select("slug,published_at")
      .order("slug")
      .range(offset, offset + 99);
    if (error) throw new Error("Unable to generate sitemap");
    for (const profile of data ?? []) {
      const languages = {
        ru: `${origin}/ru/p/${profile.slug}`,
        he: `${origin}/he/p/${profile.slug}`,
        "x-default": `${origin}/ru/p/${profile.slug}`,
      };
      for (const locale of ["ru", "he"] as const)
        entries.push({
          url: languages[locale],
          lastModified: new Date(profile.published_at),
          alternates: { languages },
        });
    }
    if (!data || data.length < 100) break;
  }
  for (const locale of ["ru", "he"] as const)
    entries.push({
      url: `${origin}/${locale}/masters`,
      alternates: {
        languages: localizedAlternates(origin, locale, "/masters").languages,
      },
    });
  for (const path of ["/privacy", "/terms"])
    for (const locale of ["ru", "he"] as const)
      entries.push({
        url: `${origin}/${locale}${path}`,
        alternates: {
          languages: localizedAlternates(origin, locale, path).languages,
        },
      });
  for (const locale of ["ru", "he"] as const)
    entries.push({
      url: `${origin}/${locale}/news`,
      alternates: {
        languages: localizedAlternates(origin, locale, "/news").languages,
      },
    });
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await client
      .from("published_news")
      .select("id,updated_at")
      .order("id")
      .range(offset, offset + 99);
    if (error) throw new Error("Unable to generate news sitemap");
    for (const post of data ?? [])
      for (const locale of ["ru", "he"] as const)
        entries.push({
          url: `${origin}/${locale}/news/${post.id}`,
          lastModified: new Date(post.updated_at),
          alternates: {
            languages: localizedAlternates(origin, locale, `/news/${post.id}`)
              .languages,
          },
        });
    if (!data || data.length < 100) break;
  }
  for (const locale of ["ru", "he"] as const)
    entries.push({
      url: `${origin}/${locale}/questions`,
      alternates: {
        languages: localizedAlternates(origin, locale, "/questions").languages,
      },
    });
  for (const locale of ["ru", "he"] as const)
    entries.push({
      url: `${origin}/${locale}/questions/rules`,
      alternates: {
        languages: localizedAlternates(origin, locale, "/questions/rules")
          .languages,
      },
    });
  const questions: {
    slug: string;
    locale: string;
    topic: string | null;
    updated_at: string;
    answered: boolean;
  }[] = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await client
      .from("qa_questions")
      .select("slug,locale,topic,updated_at,answer_count")
      .order("slug")
      .range(offset, offset + 99);
    if (error) throw new Error("Unable to generate question sitemap");
    for (const row of data ?? [])
      questions.push({ ...row, answered: row.answer_count > 0 });
    if (!data || data.length < 100) break;
  }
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
