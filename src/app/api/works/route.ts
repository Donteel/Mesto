import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { actForOwner, requestedOwner } from "@/features/profiles/editor-access";
import { getServerEnv } from "@/lib/env";
import { readImageForm, UploadError } from "@/features/uploads/images";
import { imageStorageClient } from "@/features/uploads/storage.server";
import { processVideo } from "@/features/works/video";
import { processWorkPhoto } from "@/features/works/photos";
import { isWorkPhoto, workFileType } from "@/features/works/photo-limits";
import {
  workUploadSchema,
  workChangeSchema,
  workOrderSchema,
  MAX_VIDEO_BYTES,
  MAX_WORKS,
  MAX_VIDEOS,
} from "@/features/works/schema";
import { readOwnWorks } from "@/features/works/data";
import { discardWorkAsset } from "@/features/works/storage.server";

export const runtime = "nodejs";
export const maxDuration = 120;
let processing = false;
const reply = (error: string, status: number) =>
  NextResponse.json(
    { error },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );

async function handle(request: Request, upload: boolean) {
  let active = false;
  let created: { profileId: string; assetId: string } | null = null;
  try {
    if (
      request.headers.get("origin") !==
      new URL(getServerEnv().NEXT_PUBLIC_SITE_URL).origin
    )
      return reply("forbidden", 403);
    const session = await createClient();
    const {
      data: { user },
      error,
    } = await session.auth.getUser();
    if (error?.status && error.status >= 500) return reply("unavailable", 503);
    if (!user) return reply("unauthorized", 401);
    const editor = await actForOwner(session, user, requestedOwner(request));
    if (!editor) return reply("forbidden", 403);
    const { client, ownerId } = editor;
    if (processing) return reply("busy", 429);
    processing = active = true;
    const profile = await client
      .from("profiles")
      .select("id,revision")
      .eq("owner_id", ownerId)
      .maybeSingle();
    if (profile.error) return reply("unavailable", 503);
    if (!profile.data) return reply("saveFirst", 409);
    const form = await readImageForm(request, upload ? MAX_VIDEO_BYTES : 2048);
    const reorder = !upload && form.get("intent") === "reorder";
    const allowed = upload
      ? ["file", "revision", "caption", "albumId"]
      : reorder
        ? ["intent", "order", "revision"]
        : ["assetId", "intent", "caption", "revision"];
    if (
      [...form.keys()].some(
        (key) => !allowed.includes(key) || form.getAll(key).length !== 1,
      )
    )
      return reply("invalidFile", 400);
    const parsed = upload
      ? workUploadSchema.safeParse(Object.fromEntries(form))
      : reorder
        ? workOrderSchema.safeParse(Object.fromEntries(form))
        : workChangeSchema.safeParse(Object.fromEntries(form));
    if (!parsed.success) return reply("invalidFile", 400);
    if (parsed.data.revision !== profile.data.revision)
      return reply("conflict", 409);
    let revision: number;
    if (upload) {
      const details = workUploadSchema.parse(Object.fromEntries(form));
      const file = form.get("file");
      if (!(file instanceof File) || !file.size)
        return reply("invalidFile", 400);
      const mime = workFileType(file);
      const image = isWorkPhoto(mime);
      if (
        !image &&
        !["video/mp4", "video/webm", "video/quicktime"].includes(mime)
      )
        return reply("invalidFile", 415);
      const works = await readOwnWorks(client, profile.data.id);
      if (
        works.length >= MAX_WORKS ||
        (!image &&
          works.filter((work) => work.kind === "video").length >= MAX_VIDEOS)
      )
        return reply("limit", 422);
      const bytes = Buffer.from(await file.arrayBuffer());
      const media: {
        bytes: Buffer;
        width: number;
        height: number;
        poster?: Buffer;
        duration?: number;
      } = image
        ? await processWorkPhoto(bytes, mime)
        : await processVideo(bytes, mime);
      const assetId = randomUUID();
      const path = assetId + (image ? ".webp" : ".mp4");
      const service = imageStorageClient();
      const storedPaths: string[] = [];
      try {
        const saved = await service.storage
          .from("profile-works")
          .upload(path, media.bytes, {
            contentType: image ? "image/webp" : "video/mp4",
          });
        if (saved.error) throw new Error("Unable to store work");
        storedPaths.push(path);
        if (media.poster) {
          const posterPath = assetId + "-poster.webp";
          if (
            (
              await service.storage
                .from("profile-works")
                .upload(posterPath, media.poster, { contentType: "image/webp" })
            ).error
          )
            throw new Error("Unable to store video poster");
          storedPaths.push(posterPath);
        }
        const metadata = await service.from("work_assets").insert({
          id: assetId,
          profile_id: profile.data.id,
          kind: image ? "image" : "video",
          object_path: path,
          byte_size: media.bytes.length,
          width: media.width,
          height: media.height,
          duration_seconds: media.duration ?? null,
        });
        if (metadata.error) throw new Error("Unable to record work");
        created = { profileId: profile.data.id, assetId };
      } catch {
        if (storedPaths.length)
          await service.storage.from("profile-works").remove(storedPaths);
        throw new Error("Unable to save portfolio media");
      }
      const result = await client.rpc("attach_profile_work", {
        target_asset_id: assetId,
        expected_revision: details.revision,
        new_caption: details.caption,
        target_album: details.albumId,
      });
      if (result.error)
        return reply(
          result.error.code === "40001"
            ? "conflict"
            : result.error.code === "23514"
              ? "limit"
              : "unavailable",
          result.error.code === "40001" ? 409 : 422,
        );
      revision = result.data;
      created = null;
    } else if (reorder) {
      const order = workOrderSchema.parse(Object.fromEntries(form));
      const result = await client.rpc("reorder_profile_works", {
        asset_ids: order.order,
        expected_revision: order.revision,
      });
      if (result.error)
        return reply(
          result.error.code === "40001" ? "conflict" : "unavailable",
          result.error.code === "40001" ? 409 : 422,
        );
      revision = result.data;
    } else {
      const change = workChangeSchema.parse(Object.fromEntries(form));
      const result = await client.rpc("change_profile_work", {
        target_asset_id: change.assetId,
        expected_revision: change.revision,
        new_caption: change.caption,
        remove_work: change.intent === "remove",
      });
      if (result.error)
        return reply(
          result.error.code === "40001" ? "conflict" : "unavailable",
          result.error.code === "40001" ? 409 : 403,
        );
      revision = result.data;
      if (change.intent === "remove")
        await discardWorkAsset(profile.data.id, change.assetId);
    }
    const works = await readOwnWorks(client, profile.data.id);
    for (const locale of ["ru", "he"]) {
      revalidatePath(`/${locale}/dashboard`);
      revalidatePath(`/${locale}/dashboard/profile`);
    }
    return NextResponse.json(
      { revision, works },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    if (error instanceof UploadError) return reply(error.code, error.status);
    return reply("unavailable", 503);
  } finally {
    if (created) await discardWorkAsset(created.profileId, created.assetId);
    if (active) processing = false;
  }
}
export async function POST(request: Request) {
  return handle(request, true);
}
export async function PATCH(request: Request) {
  return handle(request, false);
}
