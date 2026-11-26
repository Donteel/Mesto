import { z } from "zod";
import { publicClient } from "@/lib/supabase/public";
import {
  isFresh,
  mediaEtag,
  notModified,
  publishedHeaders,
} from "@/features/uploads/public-cache";
import {
  parseThumbWidth,
  publishedImage,
} from "@/features/uploads/media-memory";

export const dynamic = "force-dynamic";
const headers = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success)
    return new Response(null, { status: 404, headers });
  try {
    const client = publicClient();
    const key = `profile-images/${id}`;
    // Publication is rechecked on every request, so unpublishing takes effect
    // at once; only the stored bytes of a published asset come from memory.
    const profile = await client
      .from("published_profiles")
      .select("slug")
      .or(`avatar_asset_id.eq.${id},cover_asset_id.eq.${id}`)
      .limit(1)
      .maybeSingle();
    if (profile.error) return new Response(null, { status: 503, headers });
    if (!profile.data) return new Response(null, { status: 404, headers });
    const width = parseThumbWidth(request.url);
    const etag = mediaEtag(id, width ? `w${width}` : "");
    const cached = publishedHeaders(headers, etag);
    if (isFresh(request, etag)) return notModified(cached);
    // On a miss, Storage RLS independently verifies the asset is published.
    const bytes = await publishedImage(key, width, async () => {
      const image = await client.storage
        .from("profile-images")
        .download(`${id}.webp`);
      if (image.error || !image.data) return null;
      return Buffer.from(await image.data.arrayBuffer());
    });
    if (!bytes) return new Response(null, { status: 404, headers });
    return new Response(new Uint8Array(bytes), {
      headers: {
        ...cached,
        "Content-Type": "image/webp",
        "Content-Length": String(bytes.length),
      },
    });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
