import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getServerEnv } from "@/lib/env";
import type { Database } from "@/types/database";

export function imageStorageClient() {
  const env = getServerEnv();
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key?.startsWith("sb_secret_"))
    throw new Error("Image storage is not configured");
  return createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export async function discardUnusedAsset(
  service: ReturnType<typeof imageStorageClient>,
  assetId: string | null,
  profileId: string,
) {
  if (!assetId) return;
  // Delete metadata first: FK constraints atomically protect both draft and published
  // references. Once deleted, no concurrent request can attach this asset again.
  try {
    const removed = await service
      .from("profile_assets")
      .delete()
      .eq("id", assetId)
      .eq("profile_id", profileId)
      .select("object_path");
    if (removed.error || !removed.data?.length) return;
    const result = await service.storage
      .from("profile-images")
      .remove(removed.data.map((row) => row.object_path));
    if (result.error) console.warn("Unused profile image cleanup failed");
  } catch {
    // Cleanup must not turn an already committed image change into a failed save.
    console.warn("Unused profile image cleanup failed");
  }
}

export async function cleanupProfileAssets(profileId: string) {
  try {
    const service = imageStorageClient();
    const assets = await service
      .from("profile_assets")
      .select("id")
      .eq("profile_id", profileId)
      .order("created_at")
      .limit(50);
    if (assets.error) return;
    for (const asset of assets.data ?? [])
      await discardUnusedAsset(service, asset.id, profileId);
  } catch {
    console.warn("Profile image cleanup unavailable");
  }
}
