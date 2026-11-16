import type { MetadataRoute } from "next";
import { publicClient } from "@/lib/supabase/public";
import { siteOrigin } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = siteOrigin();
  const entries: MetadataRoute.Sitemap = ["ru", "he"].map((locale) => ({
    url: `${origin}/${locale}`,
  }));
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
  for (const locale of ["ru", "he"])
    entries.push({ url: `${origin}/${locale}/news` });
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await client
      .from("published_news")
      .select("id,updated_at")
      .order("id")
      .range(offset, offset + 99);
    if (error) throw new Error("Unable to generate news sitemap");
    for (const post of data ?? [])
      for (const locale of ["ru", "he"])
        entries.push({
          url: `${origin}/${locale}/news/${post.id}`,
          lastModified: new Date(post.updated_at),
        });
    if (!data || data.length < 100) break;
  }
  return entries;
}
