import "server-only";
import { randomUUID } from "node:crypto";
import { processImage } from "@/features/uploads/images";
import { imageStorageClient } from "@/features/uploads/storage.server";
import { teamPostDocument, type TeamPost } from "./team-post";

export type TeamPostResult = "published" | "exists" | "limit";

async function prepare(newsId: string, jpeg: string) {
  const image = await processImage(
    Buffer.from(jpeg, "base64"),
    "image/jpeg",
    "news",
  );
  const id = randomUUID();
  return { ...image, id, path: `${newsId}/${id}.webp` };
}

/** Stores both pictures, then the article in one database transaction. */
export async function publishTeamPost(post: TeamPost): Promise<TeamPostResult> {
  const service = imageStorageClient();
  const known = await service
    .from("news_posts")
    .select("id")
    .eq("id", post.id)
    .maybeSingle();
  if (known.error) throw new Error("Unable to read news");
  if (known.data) return "exists";
  const ru = await prepare(post.id, post.ru.image.jpeg);
  const he = await prepare(post.id, post.he.image.jpeg);
  const bucket = service.storage.from("news-images");
  let stored = false;
  try {
    for (const image of [ru, he]) {
      const upload = await bucket.upload(image.path, image.bytes, {
        contentType: "image/webp",
        cacheControl: "0",
        upsert: false,
      });
      if (upload.error) throw new Error("Unable to store news image");
    }
    const result = await service.rpc("publish_team_news", {
      target_news_id: post.id,
      news_title_ru: post.ru.title,
      news_document_ru: teamPostDocument(post.ru, ru),
      news_title_he: post.he.title,
      news_document_he: teamPostDocument(post.he, he),
      images: [ru, he].map((image) => ({
        id: image.id,
        width: image.width,
        height: image.height,
        bytes: image.bytes.length,
      })),
    });
    if (result.error?.code === "PT429") return "limit";
    if (result.error) {
      // A lost reply may hide a finished publication: keep files it may use.
      stored = !result.error.code;
      throw new Error("Unable to publish news");
    }
    stored = result.data;
    return result.data ? "published" : "exists";
  } finally {
    if (!stored)
      await bucket
        .remove([ru.path, he.path])
        .catch(() => console.warn("Unused news image cleanup failed"));
  }
}
