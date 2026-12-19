import { randomUUID } from "node:crypto";
import { actForOwner, requestedOwner } from "@/features/profiles/editor-access";
import { readImageForm, UploadError } from "@/features/uploads/images";
import { imageStorageClient } from "@/features/uploads/storage.server";
import { processWorkPhoto } from "@/features/works/photos";
import {
  MAX_WORK_PHOTO_BYTES,
  isWorkPhoto,
  workFileType,
} from "@/features/works/photo-limits";
import { FEED_STORAGE_QUOTA } from "@/features/feed/schema";
import {
  fail,
  reply,
  sameOrigin,
  signedIn,
} from "@/features/feed/request.server";

export const runtime = "nodejs";
export const maxDuration = 60;
// Photo processing is heavy: one at a time per server.
let processing = false;

// Uploads one photo for a post that is being written. The file waits (without
// a post) until the post is published; unused files are removed after a day.
export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail("forbidden", 403);
  const session = await signedIn();
  if ("response" in session) return session.response;
  const editor = await actForOwner(
    session.client,
    session.user,
    requestedOwner(request),
  );
  if (!editor) return fail("forbidden", 403);
  if (processing) return fail("busy", 429);
  processing = true;
  try {
    const service = imageStorageClient();
    const profile = await service
      .from("profiles")
      .select(
        "id,profile_publications!inner(published_slug,moderation_blocked)",
      )
      .eq("owner_id", editor.ownerId)
      .maybeSingle();
    if (profile.error) return fail("unavailable", 503);
    const publication = profile.data?.profile_publications as
      | { published_slug: string | null; moderation_blocked: boolean }
      | { published_slug: string | null; moderation_blocked: boolean }[]
      | undefined;
    const state = Array.isArray(publication) ? publication[0] : publication;
    if (!profile.data || !state?.published_slug || state.moderation_blocked)
      return fail("visible", 403);
    const used = await service
      .from("feed_post_media")
      .select("byte_size")
      .eq("profile_id", profile.data.id);
    if (used.error) return fail("unavailable", 503);
    if (
      used.data.reduce((sum, row) => sum + row.byte_size, 0) >=
      FEED_STORAGE_QUOTA
    )
      return fail("quota", 422);
    // Waiting files of one page are capped too, so uploads cannot pile up.
    const waiting = await service
      .from("feed_post_media")
      .select("id", { count: "exact", head: true })
      .eq("profile_id", profile.data.id)
      .is("post_id", null);
    if (waiting.error) return fail("unavailable", 503);
    if ((waiting.count ?? 0) >= 30) return fail("busy", 429);

    const form = await readImageForm(request, MAX_WORK_PHOTO_BYTES);
    const file = form.get("file");
    if (
      [...form.keys()].some((key) => key !== "file") ||
      !(file instanceof File) ||
      !file.size
    )
      return fail("invalidFile", 400);
    const mime = workFileType(file);
    if (!isWorkPhoto(mime)) return fail("invalidFile", 415);
    const photo = await processWorkPhoto(
      Buffer.from(await file.arrayBuffer()),
      mime,
    );
    const id = randomUUID();
    const path = `${id}.webp`;
    const saved = await service.storage
      .from("post-media")
      .upload(path, photo.bytes, { contentType: "image/webp" });
    if (saved.error) return fail("unavailable", 503);
    const row = await service.from("feed_post_media").insert({
      id,
      profile_id: profile.data.id,
      kind: "image",
      object_path: path,
      byte_size: photo.bytes.length,
      width: photo.width,
      height: photo.height,
    });
    if (row.error) {
      await service.storage.from("post-media").remove([path]);
      return fail("unavailable", 503);
    }
    return reply({ id, width: photo.width, height: photo.height });
  } catch (error) {
    if (error instanceof UploadError) return fail(error.code, error.status);
    return fail("unavailable", 503);
  } finally {
    processing = false;
  }
}
