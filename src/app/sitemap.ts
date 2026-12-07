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
  return entries;
}
