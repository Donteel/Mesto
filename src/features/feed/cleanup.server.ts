import "server-only";
import { imageStorageClient } from "@/features/uploads/storage.server";

let lastRun = 0;

/**
 * Removes photo files of deleted posts and abandoned uploads from Storage.
 * The database hands out up to 200 paths at a time; failed ones go back.
 * Runs at most every 10 minutes per app process.
 */
export async function runFeedCleanup(now = Date.now()) {
  if (now - lastRun < 10 * 60_000) return { removed: 0, skipped: true };
  lastRun = now;
  const service = imageStorageClient();
  const claimed = await service.rpc("claim_feed_media_trash");
  if (claimed.error) throw new Error("Feed cleanup claim unavailable");
  const paths = claimed.data ?? [];
  if (!paths.length) return { removed: 0, skipped: false };
  const removed = await service.storage.from("post-media").remove(paths);
  if (removed.error) {
    await service.rpc("requeue_feed_media_trash", { paths });
    throw new Error("Feed cleanup storage unavailable");
  }
  return { removed: paths.length, skipped: false };
}
