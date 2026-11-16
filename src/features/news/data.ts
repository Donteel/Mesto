import "server-only";
import { cache } from "react";
import { publicClient } from "@/lib/supabase/public";
import type { createClient } from "@/lib/supabase/server";
import { NEWS_PAGE_SIZE } from "./schema";

type Client = Awaited<ReturnType<typeof createClient>>;
export async function readNewsPage(page: number) {
  const result = await publicClient()
    .from("published_news")
    .select("id,title,body,published_at", { count: "exact" })
    .order("published_at", { ascending: false })
    .order("id")
    .range((page - 1) * NEWS_PAGE_SIZE, page * NEWS_PAGE_SIZE - 1);
  if (result.error) throw new Error("Unable to read news");
  return { rows: result.data ?? [], count: result.count ?? 0 };
}
export const readPublishedNews = cache(async (id: string) => {
  const result = await publicClient()
    .from("published_news")
    .select("id,title,body,published_at,updated_at")
    .eq("id", id)
    .maybeSingle();
  if (result.error) throw new Error("Unable to read news");
  return result.data;
});
export async function readAdminNewsPage(client: Client, page: number) {
  const result = await client
    .from("news_posts")
    .select("id,title,revision,updated_at,published_news(id)", {
      count: "exact",
    })
    .order("updated_at", { ascending: false })
    .order("id")
    .range((page - 1) * NEWS_PAGE_SIZE, page * NEWS_PAGE_SIZE - 1);
  if (result.error) throw new Error("Unable to read news drafts");
  return { rows: result.data ?? [], count: result.count ?? 0 };
}
export async function readNewsDraft(client: Client, id: string) {
  const result = await client
    .from("news_posts")
    .select("id,title,body,revision,published_news(id)")
    .eq("id", id)
    .maybeSingle();
  if (result.error) throw new Error("Unable to read news draft");
  return result.data;
}
