import sharp from "sharp";
import { afterEach, expect, test, vi } from "vitest";
import {
  publishedImage,
  resetMediaMemory,
} from "@/features/uploads/media-memory";
import {
  parseThumbWidth,
  withThumbWidth,
} from "@/features/uploads/thumb-width";

afterEach(() => {
  resetMediaMemory();
});

const photo = () =>
  sharp({
    create: {
      width: 1600,
      height: 1200,
      channels: 3,
      background: { r: 200, g: 120, b: 40 },
    },
  })
    .webp()
    .toBuffer();

test("thumbnail widths come only from the fixed list", () => {
  expect(parseThumbWidth("https://m.test/a?w=480")).toBe(480);
  expect(parseThumbWidth("https://m.test/a?poster=1&w=192")).toBe(192);
  expect(parseThumbWidth("https://m.test/a?w=500")).toBeNull();
  expect(parseThumbWidth("https://m.test/a")).toBeNull();
  expect(withThumbWidth("/api/work-media/x", 480)).toBe(
    "/api/work-media/x?w=480",
  );
  expect(withThumbWidth("/api/work-media/x?poster=1", 192)).toBe(
    "/api/work-media/x?poster=1&w=192",
  );
});

test("a published image is downloaded once and thumbnails are smaller", async () => {
  const original = await photo();
  const load = vi.fn(async () => original);
  const [a, b] = await Promise.all([
    publishedImage("bucket/id", null, load),
    publishedImage("bucket/id", null, load),
  ]);
  expect(a).toBe(original);
  expect(b).toBe(original);
  const small = await publishedImage("bucket/id", 192, load);
  expect(load).toHaveBeenCalledTimes(1);
  expect((await sharp(small!).metadata()).width).toBe(192);
  expect(small!.length).toBeLessThan(original.length);
  expect(await publishedImage("bucket/id", 192, load)).toBe(small);
});

test("a missing image is not cached", async () => {
  const load = vi.fn(async () => null);
  expect(await publishedImage("bucket/none", 480, load)).toBeNull();
  expect(await publishedImage("bucket/none", 480, load)).toBeNull();
  expect(load).toHaveBeenCalledTimes(2);
});
