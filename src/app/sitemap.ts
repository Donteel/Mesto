import type { MetadataRoute } from "next";
import { publicClient } from "@/lib/supabase/public";
import { siteOrigin } from "@/lib/site";
import { localizedAlternates } from "@/features/seo/metadata";
import { staticPaths } from "@/features/seo/sitemap-pages";
import { localPagePaths } from "@/features/local-pages/data";

export const dynamic = "force-dynamic";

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
  for (const path of staticPaths) addPage(path);
  // Landing pages "category" and "category + place" that have masters.
  for (const path of await localPagePaths()) addPage(path);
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
  return entries;
}
