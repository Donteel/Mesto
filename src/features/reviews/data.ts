import "server-only";
import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { publicClient } from "@/lib/supabase/public";
import type { Database } from "@/types/database";
import { REVIEW_PREVIEW, reviewPageSchema, type ReviewPage } from "./schema";

type Client = SupabaseClient<Database>;

/**
 * Whether cards show ratings, and whether there is a rating to sort by. Any
 * failure means "no ratings": the catalog must work without them.
 */
export const readReviewConfig = cache(async () => {
  const off = { enabled: false, rated: false };
  try {
    const { data } = await publicClient().rpc("review_config");
    const row = data?.[0];
    return row
      ? { enabled: row.enabled, rated: row.enabled && row.rated }
      : off;
  } catch {
    return off;
  }
});

/** Null while reviews are off or the page is not public. */
export async function readReviewPage(
  client: Client,
  slug: string,
): Promise<ReviewPage | null> {
  try {
    const { data } = await client.rpc("profile_review_page", {
      target_slug: slug,
      page_size: REVIEW_PREVIEW,
    });
    return reviewPageSchema
      .nullable()
      .catch(null)
      .parse(data ?? null);
  } catch {
    return null;
  }
}
