import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { actForOwner, requestedOwner } from "@/features/profiles/editor-access";
import { getServerEnv } from "@/lib/env";
import { privateProfileImagePath } from "@/features/profiles/image-path";
import { avatarCropSchema } from "@/features/profiles/avatar-crop";
import {
  MAX_IMAGE_BYTES,
  processImage,
  readImageForm,
  UploadError,
} from "@/features/uploads/images";
import {
  discardUnusedAsset,
  imageStorageClient,
} from "@/features/uploads/storage.server";

export const runtime = "nodejs";
// A single image decode per process bounds native memory on a small Node host.
let uploadInProgress = false;
const metadataSchema = z.object({
  kind: z.enum(["avatar", "cover"]),
  revision: z.coerce.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
  crop: avatarCropSchema.optional(),
});
const reply = (error: string, status: number) =>
  NextResponse.json(
    { error },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );

export async function POST(request: Request) {
  let active = false;
  try {
    const env = getServerEnv();
    if (
      request.headers.get("origin") !== new URL(env.NEXT_PUBLIC_SITE_URL).origin
    )
      return reply("forbidden", 403);
    const session = await createClient();
    const {
      data: { user },
      error: authError,
    } = await session.auth.getUser();
    if (authError && (!authError.status || authError.status >= 500))
      return reply("unavailable", 503);
    if (authError || !user) return reply("unauthorized", 401);
    const editor = await actForOwner(session, user, requestedOwner(request));
    if (!editor) return reply("forbidden", 403);
    const { client, ownerId } = editor;
    if (uploadInProgress) return reply("busy", 429);
    uploadInProgress = active = true;
    const form = await readImageForm(request);
    if (
      [...form.keys()].some(
        (key) => !["file", "kind", "revision", "crop"].includes(key),
      ) ||
      ["file", "kind", "revision"].some(
        (key) => form.getAll(key).length !== 1,
      ) ||
      form.getAll("crop").length > 1
    )
      return reply("invalidFile", 400);
    let crop: unknown;
    if (form.has("crop")) {
      const raw = form.get("crop");
      if (typeof raw !== "string" || raw.length > 300)
        return reply("invalidFile", 400);
      try {
        crop = JSON.parse(raw);
      } catch {
        return reply("invalidFile", 400);
      }
    }
    const parsed = metadataSchema.safeParse({
      kind: form.get("kind"),
      revision: form.get("revision"),
      crop,
    });
    const file = form.get("file");
    if (!parsed.success || !(file instanceof File))
      return reply("invalidFile", 400);
    if (!file.size) return reply("invalidFile", 400);
    if (file.size > MAX_IMAGE_BYTES) return reply("tooLarge", 413);
    const { data: profile, error } = await client
      .from("profiles")
      .select("id,revision,avatar_asset_id,cover_asset_id")
      .eq("owner_id", ownerId)
      .maybeSingle();
    if (error) return reply("unavailable", 503);
    if (!profile) return reply("saveFirst", 409);
    if (profile.revision !== parsed.data.revision)
      return reply("conflict", 409);
    const service = imageStorageClient();
    const image = await processImage(
      Buffer.from(await file.arrayBuffer()),
      file.type,
      parsed.data.kind,
      parsed.data.crop,
    );
    const assetId = randomUUID();
    const objectPath = `${assetId}.webp`;
    const uploaded = await service.storage
      .from("profile-images")
      .upload(objectPath, image.bytes, {
        contentType: "image/webp",
        cacheControl: "60",
        upsert: false,
      });
    if (uploaded.error) return reply("unavailable", 503);
    const recorded = await service.from("profile_assets").insert({
      id: assetId,
      profile_id: profile.id,
      kind: parsed.data.kind,
      object_path: objectPath,
      byte_size: image.bytes.length,
      width: image.width,
      height: image.height,
    });
    if (recorded.error) {
      await service.storage.from("profile-images").remove([objectPath]);
      return reply("unavailable", 503);
    }
    const column =
      parsed.data.kind === "avatar" ? "avatar_asset_id" : "cover_asset_id";
    const assetUpdate =
      parsed.data.kind === "avatar"
        ? { avatar_asset_id: assetId }
        : { cover_asset_id: assetId };
    const saved = await client
      .from("profiles")
      .update(assetUpdate)
      .eq("id", profile.id)
      .eq("owner_id", ownerId)
      .eq("revision", parsed.data.revision)
      .select("revision")
      .maybeSingle();
    if (saved.error || !saved.data) {
      await discardUnusedAsset(service, assetId, profile.id);
      return reply(
        saved.error ? "unavailable" : "conflict",
        saved.error ? 503 : 409,
      );
    }
    await discardUnusedAsset(service, profile[column], profile.id);
    revalidatePath("/ru/dashboard/profile");
    revalidatePath("/he/dashboard/profile");
    return NextResponse.json(
      { revision: saved.data.revision, url: privateProfileImagePath(assetId) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    if (error instanceof UploadError) return reply(error.code, error.status);
    return reply("unavailable", 503);
  } finally {
    if (active) uploadInProgress = false;
  }
}
