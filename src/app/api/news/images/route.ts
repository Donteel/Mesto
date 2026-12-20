import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { hasStaffPermission } from "@/features/admin/access";
import { getServerEnv } from "@/lib/env";
import {
  MAX_NEWS_IMAGE_BYTES,
  processImage,
  readImageForm,
  UploadError,
} from "@/features/uploads/images";
import { imageStorageClient } from "@/features/uploads/storage.server";
import { newsImageInput } from "@/features/news/image-input";
import { cleanupNewsImages } from "@/features/news/images.server";
import { discardFailedNewsUpload } from "@/features/news/upload-cleanup";
export const runtime = "nodejs";
let processing = false;
export async function POST(request: Request) {
  let active = false;
  let revision: number | undefined;
  let reservedId: string | undefined;
  let objectPath: string | undefined;
  let completed = false;
  const reply = (error: string, status: number) =>
    Response.json(
      { error, revision },
      { status, headers: { "Cache-Control": "private, no-store" } },
    );
  try {
    if (
      request.headers.get("origin") !==
      new URL(getServerEnv().NEXT_PUBLIC_SITE_URL).origin
    )
      return reply("forbidden", 403);
    const client = await createClient();
    const auth = await client.auth.getUser();
    if (auth.error && (!auth.error.status || auth.error.status >= 500))
      return reply("unavailable", 503);
    if (!auth.data.user) return reply("unauthorized", 401);
    if (!(await hasStaffPermission(client, auth.data.user.id, "news.edit")))
      return reply("forbidden", 403);
    if (processing) return reply("busy", 429);
    processing = active = true;
    let input;
    try {
      input = newsImageInput(
        await readImageForm(request, MAX_NEWS_IMAGE_BYTES),
      );
    } catch (error) {
      if (error instanceof UploadError) throw error;
      return reply("invalidFile", 400);
    }
    const image = await processImage(
      Buffer.from(await input.file.arrayBuffer()),
      input.file.type,
      "news",
    );
    await cleanupNewsImages();
    const assetId = randomUUID();
    const reserve = await client.rpc("admin_begin_news_upload", {
      target_news_id: input.newsId,
      expected_revision: input.revision,
      asset_id: assetId,
    });
    if (reserve.error)
      return reply(
        reserve.error.code === "PT409"
          ? "conflict"
          : reserve.error.code === "PT429"
            ? "quota"
            : "unavailable",
        reserve.error.code === "PT409"
          ? 409
          : reserve.error.code === "PT429"
            ? 429
            : 503,
      );
    revision = reserve.data;
    reservedId = assetId;
    objectPath = `${input.newsId}/${assetId}.webp`;
    const service = imageStorageClient();
    const upload = await service.storage
      .from("news-images")
      .upload(objectPath, image.bytes, {
        contentType: "image/webp",
        cacheControl: "0",
        upsert: false,
      });
    if (upload.error) return reply("unavailable", 503);
    const finish = await client.rpc("admin_finish_news_upload", {
      asset_id: assetId,
      image_width: image.width,
      image_height: image.height,
      image_bytes: image.bytes.length,
    });
    if (finish.error)
      return reply(
        finish.error.code === "42501" ? "forbidden" : "unavailable",
        finish.error.code === "42501" ? 403 : 503,
      );
    completed = true;
    return Response.json(
      { assetId, revision, width: image.width, height: image.height },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return error instanceof UploadError
      ? reply(error.code, error.status)
      : reply("unavailable", 503);
  } finally {
    if (reservedId && objectPath && !completed) {
      try {
        const service = imageStorageClient();
        await discardFailedNewsUpload(reservedId, {
          claimPending: async (assetId) => {
            const claimed = await service
              .from("news_assets")
              .update({ status: "deleting" })
              .eq("id", assetId)
              .eq("status", "pending")
              .select("object_path")
              .maybeSingle();
            if (claimed.error) throw new Error("Cleanup claim failed");
            return claimed.data;
          },
          removeObject: async (path) =>
            !(await service.storage.from("news-images").remove([path])).error,
          forget: async (assetId) => {
            await service
              .from("news_assets")
              .delete()
              .eq("id", assetId)
              .eq("status", "deleting");
          },
        });
      } catch {
        /* Expiry cleanup retries abandoned uploads. */
      }
    }
    if (active) processing = false;
  }
}
