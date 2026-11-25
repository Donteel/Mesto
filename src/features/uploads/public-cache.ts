// Asset ids are UUIDs and a stored file never changes under the same id, so a
// browser may keep a published image briefly. The short lifetime bounds how
// long an already-viewed copy survives unpublishing; after it, revalidation
// rechecks publication and answers 304 without downloading from Storage.
export const PUBLISHED_MEDIA_CACHE = "public, max-age=300";

export function mediaEtag(id: string, variant = "") {
  return `"${id}${variant ? `-${variant}` : ""}"`;
}

export function isFresh(request: Request, etag: string) {
  const header = request.headers.get("if-none-match");
  if (!header) return false;
  return header
    .split(",")
    .map((tag) => tag.trim().replace(/^W\//, ""))
    .some((tag) => tag === etag || tag === "*");
}

export function publishedHeaders(
  base: Record<string, string>,
  etag: string,
): Record<string, string> {
  return { ...base, "Cache-Control": PUBLISHED_MEDIA_CACHE, ETag: etag };
}

export function notModified(headers: Record<string, string>) {
  return new Response(null, { status: 304, headers });
}
