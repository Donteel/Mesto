import { z } from "zod";
import { publicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import {
  isFresh,
  mediaEtag,
  notModified,
  publishedHeaders,
} from "@/features/uploads/public-cache";
export const dynamic = "force-dynamic";
const headers = {
  "Cache-Control": "private, no-store",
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
    let client = publicClient();
    const snapshot = await client
      .from("published_products")
      .select("id")
      .eq("asset_id", id)
      .limit(1)
      .maybeSingle();
    if (snapshot.error) return new Response(null, { status: 503, headers });
    const etag = mediaEtag(id);
    // Drafts seen only by their owner stay private and uncached.
    const responseHeaders = snapshot.data
      ? publishedHeaders(headers, etag)
      : headers;
    if (snapshot.data && isFresh(request, etag))
      return notModified(responseHeaders);
    if (!snapshot.data) {
      const owner = await createClient();
      const {
        data: { user },
      } = await owner.auth.getUser();
      if (!user) return new Response(null, { status: 404, headers });
      const own = await owner
        .from("profiles")
        .select("id")
        .eq("owner_id", user.id)
        .maybeSingle();
      if (!own.data) return new Response(null, { status: 404, headers });
      const asset = await owner
        .from("product_assets")
        .select("id")
        .eq("id", id)
        .eq("profile_id", own.data.id)
        .maybeSingle();
      if (!asset.data) return new Response(null, { status: 404, headers });
      client = owner;
    }
    const signed = await client.storage
      .from("profile-products")
      .createSignedUrl(id + ".webp", 60);
    if (signed.error || !signed.data)
      return new Response(null, { status: 404, headers });
    const source = await fetch(signed.data.signedUrl, {
      cache: "no-store",
      signal: request.signal,
    });
    if (!source.ok) {
      await source.body?.cancel();
      return new Response(null, { status: 404, headers });
    }
    return new Response(source.body, {
      headers: { ...responseHeaders, "Content-Type": "image/webp" },
    });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
