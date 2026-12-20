import { z } from "zod";
import { publicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import { hasStaffPermission } from "@/features/admin/access";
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
    const client = publicClient();
    const key = `profile-products/${id}`;
    const snapshot = await client
      .from("published_products")
      .select("id")
      .eq("asset_id", id)
      .limit(1)
      .maybeSingle();
    if (snapshot.error) return new Response(null, { status: 503, headers });
    const published = !!snapshot.data;
    if (published) {
      const width = parseThumbWidth(request.url);
      const etag = mediaEtag(id, width ? `w${width}` : "");
      const responseHeaders = publishedHeaders(headers, etag);
      if (isFresh(request, etag)) return notModified(responseHeaders);
      const bytes = await publishedImage(key, width, async () => {
        const file = await client.storage
          .from("profile-products")
          .download(id + ".webp");
        if (file.error || !file.data) return null;
        return Buffer.from(await file.data.arrayBuffer());
      });
      if (!bytes) return new Response(null, { status: 404, headers });
      return new Response(new Uint8Array(bytes), {
        headers: {
          ...responseHeaders,
          "Content-Type": "image/webp",
          "Content-Length": String(bytes.length),
        },
      });
    }
    // Drafts seen only by their owner stay private and uncached.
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
    let asset = own.data
      ? await owner
          .from("product_assets")
          .select("id")
          .eq("id", id)
          .eq("profile_id", own.data.id)
          .maybeSingle()
      : null;
    // Administrators editing another specialist see that draft media too.
    if (
      !asset?.data &&
      (await hasStaffPermission(owner, user.id, "profiles.view"))
    )
      asset = await owner
        .from("product_assets")
        .select("id")
        .eq("id", id)
        .maybeSingle();
    if (!asset?.data) return new Response(null, { status: 404, headers });
    const signed = await owner.storage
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
      headers: { ...headers, "Content-Type": "image/webp" },
    });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
