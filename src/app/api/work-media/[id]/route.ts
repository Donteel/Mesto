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
      .from("published_works")
      .select("kind")
      .eq("asset_id", id)
      .maybeSingle();
    if (snapshot.error) return new Response(null, { status: 503, headers });
    let kind = snapshot.data?.kind;
    const published = !!kind;
    if (!kind) {
      const owner = await createClient();
      const {
        data: { user },
      } = await owner.auth.getUser();
      if (!user) return new Response(null, { status: 404, headers });
      const profile = await owner
        .from("profiles")
        .select("id")
        .eq("owner_id", user.id)
        .maybeSingle();
      if (!profile.data) return new Response(null, { status: 404, headers });
      const asset = await owner
        .from("work_assets")
        .select("kind")
        .eq("id", id)
        .eq("profile_id", profile.data.id)
        .maybeSingle();
      if (!asset.data) return new Response(null, { status: 404, headers });
      client = owner;
      kind = asset.data.kind;
    }
    const poster = new URL(request.url).searchParams.get("poster") === "1";
    if (poster && kind !== "video")
      return new Response(null, { status: 404, headers });
    const etag = mediaEtag(id, poster ? "poster" : "");
    // Drafts seen only by their owner stay private and uncached.
    const responseHeaders = published
      ? publishedHeaders(headers, etag)
      : headers;
    if (published && isFresh(request, etag))
      return notModified(responseHeaders);
    const path = poster
      ? id + "-poster.webp"
      : id + (kind === "video" ? ".mp4" : ".webp");
    // Stream from Storage without buffering videos. The stable app URL rechecks
    // publication/ownership on every Range request; signed URLs stay server-side.
    const signed = await client.storage
      .from("profile-works")
      .createSignedUrl(path, 60);
    if (signed.error || !signed.data)
      return new Response(null, { status: 404, headers });
    const range = request.headers.get("range");
    if (range && (range.length > 80 || !/^bytes=\d*-\d*$/.test(range)))
      return new Response(null, { status: 416, headers });
    const source = await fetch(signed.data.signedUrl, {
      cache: "no-store",
      signal: request.signal,
      headers: {
        "Accept-Encoding": "identity",
        ...(range ? { Range: range } : {}),
      },
    });
    if (![200, 206, 416].includes(source.status)) {
      await source.body?.cancel();
      return new Response(null, { status: 404, headers });
    }
    const outputHeaders = new Headers({
      ...responseHeaders,
      "Content-Type": kind === "video" && !poster ? "video/mp4" : "image/webp",
      "Accept-Ranges": "bytes",
    });
    for (const name of ["content-length", "content-range"]) {
      const value = source.headers.get(name);
      if (value) outputHeaders.set(name, value);
    }
    return new Response(source.body, {
      status: source.status,
      headers: outputHeaders,
    });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
