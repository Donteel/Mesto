import { expect, test } from "vitest";
import {
  isFresh,
  mediaEtag,
  notModified,
  publishedHeaders,
} from "@/features/uploads/public-cache";

const id = "8f0c2b0e-6f1a-4d3c-9a43-2b8f6a1d9e10";

test("published media gets a short public cache and a stable etag", () => {
  const headers = publishedHeaders(
    {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
    mediaEtag(id, "poster"),
  );
  expect(headers).toEqual({
    "Cache-Control": "public, max-age=300",
    ETag: `"${id}-poster"`,
    "X-Content-Type-Options": "nosniff",
  });
});

test("revalidation matches strong, weak and listed etags only", () => {
  const etag = mediaEtag(id);
  const req = (value?: string) =>
    new Request("https://mesto.test/x", {
      headers: value ? { "If-None-Match": value } : {},
    });
  expect(isFresh(req(), etag)).toBe(false);
  expect(isFresh(req(etag), etag)).toBe(true);
  expect(isFresh(req(`W/${etag}`), etag)).toBe(true);
  expect(isFresh(req(`"other", ${etag}`), etag)).toBe(true);
  expect(isFresh(req(mediaEtag(id, "poster")), etag)).toBe(false);
  expect(notModified({ ETag: etag }).status).toBe(304);
});
