import { z } from "zod";
import { publicClient } from "@/lib/supabase/public";
import {
  isFresh,
  mediaEtag,
  notModified,
  publishedHeaders,
} from "@/features/uploads/public-cache";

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
    const profile = await client
      .from("published_profiles")
      .select("slug")
      .or(`avatar_asset_id.eq.${id},cover_asset_id.eq.${id}`)
      .limit(1)
      .maybeSingle();
    if (profile.error) return new Response(null, { status: 503, headers });
    if (!profile.data) return new Response(null, { status: 404, headers });
    const etag = mediaEtag(id);
    const cached = publishedHeaders(headers, etag);
    if (isFresh(request, etag)) return notModified(cached);
    // Storage RLS independently verifies that this exact asset is still published.
    const image = await client.storage
      .from("profile-images")
      .download(`${id}.webp`);
    if (image.error || !image.data)
      return new Response(null, { status: 404, headers });
    return new Response(await image.data.arrayBuffer(), {
      headers: {
        ...cached,
        "Content-Type": "image/webp",
        "Content-Length": String(image.data.size),
      },
    });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
