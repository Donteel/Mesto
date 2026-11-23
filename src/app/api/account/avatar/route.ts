import { randomUUID } from "node:crypto";
import { z } from "zod";
import { avatarCropSchema } from "@/features/profiles/avatar-crop";
import {
  processImage,
  readImageForm,
  UploadError,
} from "@/features/uploads/images";
import { imageStorageClient } from "@/features/uploads/storage.server";
import { readAccountIdentity } from "@/features/account/data";
import {
  accountReply,
  accountFailure,
  validAccountOrigin,
  accountSession,
  discardAccountAvatar,
} from "@/features/account/server";

export const runtime = "nodejs";
let uploadInProgress = false;
const metadataSchema = z.object({
  revision: z.coerce.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  crop: avatarCropSchema.optional(),
});
export async function POST(request: Request) {
  let active = false;
  let pendingAsset: string | null = null;
  let ownerId: string | null = null;
  try {
    if (!validAccountOrigin(request))
      return accountReply({ error: "forbidden" }, 403);
    const { client, user } = await accountSession();
    if (!user) return accountReply({ error: "unauthorized" }, 401);
    ownerId = user.id;
    if (uploadInProgress) return accountReply({ error: "busy" }, 429);
    uploadInProgress = active = true;
    const form = await readImageForm(request);
    if (
      [...form.keys()].some(
        (key) => !["file", "revision", "crop"].includes(key),
      ) ||
      ["file", "revision"].some((key) => form.getAll(key).length !== 1) ||
      form.getAll("crop").length > 1
    )
      return accountReply({ error: "invalidFile" }, 400);
    let crop: unknown;
    if (form.has("crop")) {
      const raw = form.get("crop");
      if (typeof raw !== "string" || raw.length > 300)
        return accountReply({ error: "invalidFile" }, 400);
      try {
        crop = JSON.parse(raw);
      } catch {
        return accountReply({ error: "invalidFile" }, 400);
      }
    }
    const parsed = metadataSchema.safeParse({
      revision: form.get("revision"),
      crop,
    });
    const file = form.get("file");
    if (!parsed.success || !(file instanceof File))
      return accountReply({ error: "invalidFile" }, 400);
    const before = await readAccountIdentity(client, user.id);
    if (before.revision !== parsed.data.revision)
      return accountReply({ error: "conflict" }, 409);
    const image = await processImage(
      Buffer.from(await file.arrayBuffer()),
      file.type,
      "avatar",
      parsed.data.crop,
    );
    const service = imageStorageClient();
    const id = randomUUID();
    const path = `${id}.webp`;
    const uploaded = await service.storage
      .from("account-avatars")
      .upload(path, image.bytes, {
        contentType: "image/webp",
        cacheControl: "60",
        upsert: false,
      });
    if (uploaded.error) return accountFailure();
    const recorded = await service.from("account_avatar_assets").insert({
      id,
      owner_id: user.id,
      byte_size: image.bytes.length,
      width: image.width,
      height: image.height,
    });
    if (recorded.error) {
      await service.storage.from("account-avatars").remove([path]);
      return accountFailure();
    }
    pendingAsset = id;
    const saved = await client.rpc("save_account_identity", {
      expected_revision: parsed.data.revision,
      change_avatar: true,
      target_avatar: id,
    });
    if (saved.error) return accountFailure(saved.error.code);
    pendingAsset = null;
    await discardAccountAvatar(
      before.avatarUrl?.split("/").at(-1) ?? null,
      user.id,
    );
    return accountReply({
      displayName: before.displayName,
      avatarUrl: `/api/account/avatar/${id}`,
      revision: saved.data,
    });
  } catch (error) {
    return error instanceof UploadError
      ? accountReply({ error: error.code }, error.status)
      : accountFailure();
  } finally {
    if (pendingAsset && ownerId)
      await discardAccountAvatar(pendingAsset, ownerId);
    if (active) uploadInProgress = false;
  }
}
