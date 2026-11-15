import "server-only";
import { imageStorageClient } from "@/features/uploads/storage.server";
export async function cleanupProductAssets(
  profileId: string,
  assetId?: string,
) {
  try {
    const service = imageStorageClient();
    let query = service
      .from("product_assets")
      .select("id")
      .eq("profile_id", profileId)
      .order("id")
      .limit(100);
    if (assetId) query = query.eq("id", assetId);
    else
      query = query.lt(
        "created_at",
        new Date(Date.now() - 60 * 60 * 1000).toISOString(),
      );
    // Broad cleanup must not delete another request's upload before its attach RPC.
    const [assets, draft, published] = await Promise.all([
      query,
      service
        .from("profile_products")
        .select("asset_id")
        .eq("profile_id", profileId),
      service
        .from("profiles")
        .select("slug")
        .eq("id", profileId)
        .maybeSingle()
        .then(async (own) =>
          own.data
            ? service
                .from("published_products")
                .select("asset_id")
                .eq("profile_slug", own.data.slug)
            : { data: [], error: own.error },
        ),
    ]);
    if (assets.error || draft.error || published.error) return;
    const referenced = new Set(
      [...(draft.data ?? []), ...(published.data ?? [])].map(
        (row) => row.asset_id,
      ),
    );
    for (const asset of assets.data ?? []) {
      if (referenced.has(asset.id)) continue;
      // Both draft and published foreign keys protect still-referenced photographs.
      const removed = await service
        .from("product_assets")
        .delete()
        .eq("id", asset.id)
        .eq("profile_id", profileId)
        .select("object_path");
      if (!removed.error && removed.data?.length) {
        const result = await service.storage
          .from("profile-products")
          .remove(removed.data.map((row) => row.object_path));
        if (result.error) console.warn("Unused product photo cleanup failed");
      }
    }
  } catch {
    console.warn("Product asset cleanup unavailable");
  }
}
