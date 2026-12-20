import { z } from "zod";
import { publicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import { hasStaffPermission } from "@/features/admin/access";
import {
  PUBLISHED_MEDIA_CACHE,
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
const PUBLISHED_VIDEO_LINK_SECONDS = 2 * 60 * 60;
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
    const key = `profile-works/${id}`;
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
      let asset = profile.data
        ? await owner
            .from("work_assets")
            .select("kind")
            .eq("id", id)
            .eq("profile_id", profile.data.id)
            .maybeSingle()
        : null;
      // Administrators editing another specialist see that draft media too.
      if (
        !asset?.data &&
        (await hasStaffPermission(owner, user.id, "profiles.view"))
      )
        asset = await owner
          .from("work_assets")
          .select("kind")
          .eq("id", id)
          .maybeSingle();
      if (!asset?.data) return new Response(null, { status: 404, headers });
      client = owner;
      kind = asset.data.kind;
    }
    const poster = new URL(request.url).searchParams.get("poster") === "1";
    if (poster && kind !== "video")
      return new Response(null, { status: 404, headers });
    const still = kind !== "video" || poster;
    const width = published && still ? parseThumbWidth(request.url) : null;
    const etag = mediaEtag(
      id,
      [poster ? "poster" : "", width ? `w${width}` : ""]
        .filter(Boolean)
        .join("-"),
    );
    // Drafts seen only by their owner stay private and uncached.
    const responseHeaders = published
      ? publishedHeaders(headers, etag)
      : headers;
    if (published && isFresh(request, etag))
      return notModified(responseHeaders);
    const path = poster
      ? id + "-poster.webp"
      : id + (kind === "video" ? ".mp4" : ".webp");
    // Published photos and posters are small and come from memory when they
    // can; videos keep streaming from Storage with Range support.
    if (published && still) {
      const bytes = await publishedImage(
        `${key}${poster ? "-poster" : ""}`,
        width,
        async () => {
          const file = await client.storage
            .from("profile-works")
            .download(path);
          if (file.error || !file.data) return null;
          return Buffer.from(await file.data.arrayBuffer());
        },
      );
      if (!bytes) return new Response(null, { status: 404, headers });
      return new Response(new Uint8Array(bytes), {
        headers: {
          ...responseHeaders,
          "Content-Type": "image/webp",
          "Content-Length": String(bytes.length),
        },
      });
    }
    // A published video plays straight from Storage: the browser gets a
    // short-lived signed link and asks Storage for its byte ranges itself.
    // Passing every range through this server made short videos stutter,
    // since each one cost two extra round trips. The link outlives a long
    // pause; the redirect is cached briefly, well within the link's life.
    if (published) {
      const signed = await client.storage
        .from("profile-works")
        .createSignedUrl(path, PUBLISHED_VIDEO_LINK_SECONDS);
      if (signed.error || !signed.data)
        return new Response(null, { status: 404, headers });
      return new Response(null, {
        status: 302,
        headers: {
          ...headers,
          "Cache-Control": PUBLISHED_MEDIA_CACHE,
          Location: signed.data.signedUrl,
        },
      });
    }
    // Drafts seen only by their owner stream through here without buffering,
    // rechecking ownership on every Range request; their links stay private.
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
