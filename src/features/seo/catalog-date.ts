import "server-only";
import { cache } from "react";
import { publicClient } from "@/lib/supabase/public";

/**
 * When the public catalog last changed: the newest published specialist
 * page. A real date for dateModified; null if the database is unavailable.
 */
export const latestCatalogUpdate = cache(async (): Promise<string | null> => {
  try {
    const { data, error } = await publicClient()
      .from("published_profiles")
      .select("published_at")
      .order("published_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    return error || !data?.published_at ? null : data.published_at;
  } catch {
    return null;
  }
});
