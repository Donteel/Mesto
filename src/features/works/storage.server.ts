import "server-only";
import { imageStorageClient } from "@/features/uploads/storage.server";

export async function discardWorkAsset(profileId: string, assetId: string) {
  try {
    const service = imageStorageClient();
    const removed = await service
      .from("work_assets")
      .delete()
      .eq("id", assetId)
      .eq("profile_id", profileId)
      .select("object_path,kind")
      .maybeSingle();
    // Foreign keys retain any asset still referenced by the draft or publication.
    if (removed.error) {
      if (removed.error.code !== "23503")
        console.warn("Portfolio metadata cleanup failed", removed.error.code);
      return;
    }
    if (!removed.data) return;
    const paths = [removed.data.object_path];
    if (removed.data.kind === "video") paths.push(assetId + "-poster.webp");
    if ((await service.storage.from("profile-works").remove(paths)).error)
      console.warn("Unused portfolio media cleanup failed");
  } catch {
    console.warn("Unused portfolio media cleanup failed");
  }
}
export async function cleanupWorkAssets(profileId: string) {
  try {
    const service = imageStorageClient();
    const [assets, draft, published] = await Promise.all([
      service.from("work_assets").select("id").eq("profile_id", profileId),
      service
        .from("profile_works")
        .select("asset_id")
        .eq("profile_id", profileId),
      service
        .from("published_works")
        .select("asset_id,work_assets!inner(profile_id)")
        .eq("work_assets.profile_id", profileId),
    ]);
    const failed = assets.error ?? draft.error ?? published.error;
    if (failed || !assets.data) {
      console.warn("Portfolio cleanup query failed", failed?.code);
      return;
    }
    const used = new Set(
      [...(draft.data ?? []), ...(published.data ?? [])].map(
        (row) => row.asset_id,
      ),
    );
    for (const asset of assets.data)
      if (!used.has(asset.id)) await discardWorkAsset(profileId, asset.id);
  } catch {
    console.warn("Portfolio cleanup unavailable");
  }
}
