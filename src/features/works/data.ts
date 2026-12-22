import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { MAX_WORKS, type WorkItem } from "./schema";

export async function readOwnWorks(
  client: SupabaseClient<Database>,
  profileId: string,
): Promise<WorkItem[]> {
  const result = await client
    .from("profile_works")
    .select("asset_id,caption,work_assets(kind,width,height,duration_seconds)")
    .eq("profile_id", profileId)
    .order("position")
    .order("asset_id")
    .limit(MAX_WORKS);
  if (result.error) throw new Error("Unable to load portfolio");
  return (result.data ?? []).map((row) => ({
    assetId: row.asset_id,
    caption: row.caption,
    kind: row.work_assets!.kind as "image" | "video",
    width: row.work_assets!.width,
    height: row.work_assets!.height,
    duration: row.work_assets!.duration_seconds,
  }));
}
