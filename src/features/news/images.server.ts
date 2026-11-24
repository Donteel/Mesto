import "server-only";
import { imageStorageClient } from "@/features/uploads/storage.server";
/** Metadata is claimed under row locks first. A deleting asset cannot be reattached. */
export async function cleanupNewsImages() {
  try {
    const service = imageStorageClient();
    const claimed = await service.rpc("claim_news_asset_cleanup", {});
    if (claimed.error) return;
    for (const asset of claimed.data ?? []) {
      const removed = await service.storage
        .from("news-images")
        .remove([asset.object_path]);
      if (!removed.error)
        await service
          .from("news_assets")
          .delete()
          .eq("id", asset.id)
          .eq("status", "deleting");
    }
  } catch {
    console.warn("News image cleanup unavailable");
  }
}
