import { expect, it } from "vitest";
import sharp from "sharp";
import { readFile } from "node:fs/promises";
import { processImage } from "../../src/features/uploads/images";
import { processWorkPhoto } from "../../src/features/works/photos";
import { workFileType } from "../../src/features/works/photo-limits";
import {
  workChangeSchema,
  workMediaPath,
} from "../../src/features/works/schema";

it("keeps portfolio photo proportions and avoids enlarging small photos", async () => {
  const portrait = await sharp({
    create: { width: 400, height: 700, channels: 3, background: "#235c48" },
  })
    .png()
    .toBuffer();
  const small = await processImage(portrait, "work");
  expect([small.width, small.height]).toEqual([400, 700]);
  const landscape = await sharp({
    create: { width: 2400, height: 1200, channels: 3, background: "#235c48" },
  })
    .jpeg()
    .toBuffer();
  const resized = await processImage(landscape, "work");
  expect([resized.width, resized.height]).toEqual([1600, 800]);
  expect((await sharp(resized.bytes).metadata()).format).toBe("webp");
});
it("rejects invalid portfolio mutation targets, stale-shaped revisions and excessive captions", () => {
  const valid = {
    assetId: "c1f7c3bc-8ec1-49ba-96c9-26f8a3e417c1",
    revision: 2,
    intent: "caption",
    caption: " עבודה ",
  };
  expect(workChangeSchema.parse(valid).caption).toBe("עבודה");
  for (const input of [
    { ...valid, assetId: "../private" },
    { ...valid, revision: 0 },
    { ...valid, intent: "publish" },
    { ...valid, caption: "a".repeat(201) },
  ])
    expect(workChangeSchema.safeParse(input).success).toBe(false);
  expect(workMediaPath(valid.assetId, true)).toBe(
    `/api/work-media/${valid.assetId}?poster=1`,
  );
});

it("accepts a 48 MP phone JPEG, applies EXIF orientation and strips metadata", async () => {
  const jpeg = await sharp({
    create: { width: 8064, height: 6048, channels: 3, background: "#235c48" },
  })
    .jpeg()
    .withMetadata({ orientation: 6 })
    .toBuffer();
  const result = await processWorkPhoto(jpeg);
  expect([result.width, result.height]).toEqual([1200, 1600]);
  const metadata = await sharp(result.bytes).metadata();
  expect(metadata.exif).toBeUndefined();
  expect(metadata.orientation).toBeUndefined();
}, 15_000);

it("accepts phone JPEGs over the old 5 MB limit and still bounds dimensions", async () => {
  const jpeg = await sharp({
    create: { width: 100, height: 200, channels: 3, background: "red" },
  })
    .jpeg()
    .toBuffer();
  const padded = Buffer.concat([jpeg, Buffer.alloc(6 * 1024 * 1024)]);
  expect((await processWorkPhoto(padded)).height).toBe(200);
  const panorama = await sharp({
    create: { width: 12000, height: 3000, channels: 3, background: "red" },
  })
    .jpeg()
    .toBuffer();
  expect((await processWorkPhoto(panorama)).width).toBe(1600);
  const huge = await sharp({
    create: { width: 9000, height: 6000, channels: 3, background: "red" },
  })
    .jpeg()
    .toBuffer();
  await expect(processWorkPhoto(huge)).rejects.toThrow("tooManyPixels");
});

it("recognizes HEIC from file pickers with missing MIME and rejects forged HEIC", async () => {
  expect(workFileType({ name: "IMG_1234.HEIC", type: "" })).toBe("image/heic");
  expect(
    workFileType({ name: "IMG_1234.heif", type: "application/octet-stream" }),
  ).toBe("image/heif");
  expect(workFileType({ name: "attack.heic", type: "image/svg+xml" })).toBe(
    "image/svg+xml",
  );
  await expect(processWorkPhoto(Buffer.from("fake"))).rejects.toThrow(
    "unsupported",
  );
});

it("decodes the primary HEIC image to a bounded WebP without private metadata", async () => {
  const fixture = await readFile(
    new URL("../fixtures/portfolio.heic", import.meta.url),
  );
  const result = await processWorkPhoto(fixture);
  expect(result.width).toBe(1280);
  expect(result.height).toBe(854);
  const metadata = await sharp(result.bytes).metadata();
  expect(metadata.format).toBe("webp");
  expect(metadata.exif).toBeUndefined();
}, 35_000);
