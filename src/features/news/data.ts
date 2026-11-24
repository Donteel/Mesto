import "server-only";
import { cache } from "react";
import { publicClient } from "@/lib/supabase/public";
import type { createClient } from "@/lib/supabase/server";
import type { Locale } from "@/i18n/config";
import { localizeNews } from "./presentation";
import { NEWS_PAGE_SIZE } from "./schema";

type Client = Awaited<ReturnType<typeof createClient>>;
export async function readNewsPage(page: number, locale: Locale) {
  const result = await publicClient()
    .from("published_news")
    .select("id,title,body,title_he,body_he,published_at", { count: "exact" })
    .order("published_at", { ascending: false })
    .order("id")
    .range((page - 1) * NEWS_PAGE_SIZE, page * NEWS_PAGE_SIZE - 1);
  if (result.error) throw new Error("Unable to read news");
  return {
    rows: (result.data ?? []).map((post) => localizeNews(post, locale)),
    count: result.count ?? 0,
  };
}
export const readPublishedNews = cache(async (id: string, locale: Locale) => {
  const result = await publicClient()
    .from("published_news")
    .select(
      "id,title,body,title_he,body_he,document_ru,document_he,published_at,updated_at",
    )
    .eq("id", id)
    .maybeSingle();
  if (result.error) throw new Error("Unable to read news");
  return result.data ? localizeNews(result.data, locale) : null;
});
export async function readAdminNewsPage(
  client: Client,
  page: number,
  locale: Locale,
) {
  const result = await client
    .from("news_posts")
    .select("id,title,title_he,revision,updated_at,published_news(id)", {
      count: "exact",
    })
    .order("updated_at", { ascending: false })
    .order("id")
    .range((page - 1) * NEWS_PAGE_SIZE, page * NEWS_PAGE_SIZE - 1);
  if (result.error) throw new Error("Unable to read news drafts");
  return {
    rows: (result.data ?? []).map((post) => ({
      ...post,
      title:
        locale === "he"
          ? post.title_he || post.title
          : post.title || post.title_he,
    })),
    count: result.count ?? 0,
  };
}
export async function readNewsDraft(client: Client, id: string) {
  const result = await client
    .from("news_posts")
    .select(
      "id,title,body,title_he,body_he,document_ru,document_he,revision,published_news(id)",
    )
    .eq("id", id)
    .maybeSingle();
  if (result.error) throw new Error("Unable to read news draft");
  return result.data;
}
export async function readNewsAssets(client: Client, id: string) {
  const result = await client
    .from("news_assets")
    .select("id,width,height")
    .eq("news_id", id)
    .eq("status", "ready")
    .order("created_at");
  if (result.error) throw new Error("Unable to read news images");
  return (result.data ?? []).filter(
    (asset): asset is { id: string; width: number; height: number } =>
      asset.width !== null && asset.height !== null,
  );
}
