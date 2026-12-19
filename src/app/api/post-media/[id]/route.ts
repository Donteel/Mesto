import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { imageStorageClient } from "@/features/uploads/storage.server";
import {
  isFresh,
  mediaEtag,
  notModified,
  publishedHeaders,
} from "@/features/uploads/public-cache";
import {
  parseThumbWidth,
  publishedImage,
  thumbnail,
} from "@/features/uploads/media-memory";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

// Photos of feed posts. The database decides who may see a file: everyone for
// a visible post; the page owner and administrators also for hidden posts and
// photos still waiting for their post.
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success)
    return new Response(null, { status: 404, headers });
  try {
    const session = await createClient();
    const access = await session.rpc("feed_media_access", {
      target_media: id,
    });
    if (access.error) return new Response(null, { status: 503, headers });
    const file = access.data[0];
    if (!file || file.kind !== "image")
      return new Response(null, { status: 404, headers });
    const width = parseThumbWidth(request.url);
    const download = async () => {
      const stored = await imageStorageClient()
        .storage.from("post-media")
        .download(file.object_path);
      if (stored.error || !stored.data) return null;
      return Buffer.from(await stored.data.arrayBuffer());
    };
    if (!file.public_file) {
      const original = await download();
      if (!original) return new Response(null, { status: 404, headers });
      const bytes = width ? await thumbnail(original, width) : original;
      return new Response(new Uint8Array(bytes), {
        headers: {
          ...headers,
          "Content-Type": "image/webp",
          "Content-Length": String(bytes.length),
        },
      });
    }
    const etag = mediaEtag(id, width ? `w${width}` : "");
    const responseHeaders = publishedHeaders(headers, etag);
    if (isFresh(request, etag)) return notModified(responseHeaders);
    const bytes = await publishedImage(`post-media/${id}`, width, download);
    if (!bytes) return new Response(null, { status: 404, headers });
    return new Response(new Uint8Array(bytes), {
      headers: {
        ...responseHeaders,
        "Content-Type": "image/webp",
        "Content-Length": String(bytes.length),
      },
    });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
