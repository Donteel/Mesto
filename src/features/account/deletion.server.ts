import "server-only";
import { imageStorageClient } from "@/features/uploads/storage.server";

type Service = ReturnType<typeof imageStorageClient>;
type StoredFiles = Record<string, string[]>;

/** Collects every uploaded file that belongs to the account before the rows disappear. */
export async function collectAccountFiles(
  service: Service,
  userId: string,
): Promise<StoredFiles> {
  const files: StoredFiles = {
    "profile-images": [],
    "profile-works": [],
    "profile-products": [],
    "account-avatars": [],
  };
  const avatars = await service
    .from("account_avatar_assets")
    .select("id")
    .eq("owner_id", userId);
  if (avatars.error) throw new Error("Account photo lookup failed");
  files["account-avatars"] = avatars.data.map((row) => `${row.id}.webp`);
  const profiles = await service
    .from("profiles")
    .select("id")
    .eq("owner_id", userId);
  if (profiles.error) throw new Error("Profile lookup failed");
  const ids = profiles.data.map((row) => row.id);
  if (!ids.length) return files;
  const [images, works, products] = await Promise.all([
    service.from("profile_assets").select("object_path").in("profile_id", ids),
    service
      .from("work_assets")
      .select("id,object_path,kind")
      .in("profile_id", ids),
    service.from("product_assets").select("object_path").in("profile_id", ids),
  ]);
  if (images.error || works.error || products.error)
    throw new Error("Media lookup failed");
  files["profile-images"] = images.data.map((row) => row.object_path);
  files["profile-works"] = works.data.flatMap((row) =>
    row.kind === "video"
      ? [row.object_path, `${row.id}-poster.webp`]
      : [row.object_path],
  );
  files["profile-products"] = products.data.map((row) => row.object_path);
  return files;
}

/** Files are removed after the account itself is gone; a failure only leaves unreachable files. */
export async function removeAccountFiles(service: Service, files: StoredFiles) {
  for (const [bucket, paths] of Object.entries(files)) {
    for (let start = 0; start < paths.length; start += 100) {
      try {
        const result = await service.storage
          .from(bucket)
          .remove(paths.slice(start, start + 100));
        if (result.error) console.warn("Deleted account media cleanup failed");
      } catch {
        console.warn("Deleted account media cleanup failed");
      }
    }
  }
}
