import { publicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import { newsIdSchema } from "@/features/news/schema";
import {
  isFresh,
  mediaEtag,
  notModified,
  publishedHeaders,
} from "@/features/uploads/public-cache";
export const runtime = "nodejs";
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    Vary: "Cookie",
  };
  const { id } = await params;
  if (!newsIdSchema.safeParse(id).success)
    return new Response(null, { status: 404, headers });
  try {
    let client = publicClient();
    let result = await client
      .from("news_assets")
      .select("object_path")
      .eq("id", id)
      .maybeSingle();
    if (result.error) return new Response(null, { status: 503, headers });
    const published = !!result.data;
    if (!result.data) {
      client = await createClient();
      result = await client
        .from("news_assets")
        .select("object_path")
        .eq("id", id)
        .maybeSingle();
    }
    if (result.error) return new Response(null, { status: 503, headers });
    if (!result.data) return new Response(null, { status: 404, headers });
    const etag = mediaEtag(id);
    // Draft images seen only by editors stay private and uncached.
    const responseHeaders = published
      ? publishedHeaders(headers, etag)
      : headers;
    if (published && isFresh(request, etag))
      return notModified(responseHeaders);
    // Storage RLS rechecks publication/admin access at the actual download.
    const file = await client.storage
      .from("news-images")
      .download(result.data.object_path);
    if (file.error || !file.data)
      return new Response(null, { status: 404, headers });
    return new Response(file.data, {
      headers: {
        ...responseHeaders,
        "Content-Type": "image/webp",
        "Content-Disposition": "inline",
      },
    });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
