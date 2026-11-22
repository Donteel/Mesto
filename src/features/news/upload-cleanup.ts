type UploadCleanupStore = {
  claimPending: (assetId: string) => Promise<{ object_path: string } | null>;
  removeObject: (objectPath: string) => Promise<boolean>;
  forget: (assetId: string) => Promise<void>;
};
/** A lost finish response may conceal a committed ready asset. Never remove its bytes. */
export async function discardFailedNewsUpload(
  assetId: string,
  store: UploadCleanupStore,
) {
  const claimed = await store.claimPending(assetId);
  if (!claimed) return;
  if (await store.removeObject(claimed.object_path))
    await store.forget(assetId);
}
