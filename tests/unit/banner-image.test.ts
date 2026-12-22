import { describe, expect, it, vi } from "vitest";
import sharp from "sharp";

vi.mock("server-only", () => ({}));
vi.mock("@/features/uploads/storage.server", () => ({
  imageStorageClient: vi.fn(),
}));
const { playTimes, processBannerImage } =
  await import("../../src/features/banners/image.server");
const { bannerImage, isBannerImage } =
  await import("../../src/features/banners/presentation");

const picture = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: "#2d6a4f" } });
async function gif(frames: number, width = 60, height = 40) {
  const pages = await Promise.all(
    Array.from({ length: frames }, (_, index) =>
      sharp({
        create: {
          width,
          height,
          channels: 3,
          background: { r: (index * 90) % 255, g: 80, b: 120 },
        },
      })
        .png()
        .toBuffer(),
    ),
  );
  return sharp(pages, { join: { animated: true } })
    .gif({ delay: pages.map(() => 200), loop: 0 })
    .toBuffer();
}

describe("banner pictures", () => {
  it("crops a photo of any shape to the 300x250 format", async () => {
    const source = await picture(900, 2000).jpeg().toBuffer();
    const { still, animation } = await processBannerImage(source);
    expect(animation).toBeNull();
    expect(await sharp(still).metadata()).toMatchObject({
      format: "webp",
      width: 1200,
      height: 1000,
    });
  });
  it("keeps a GIF moving, but not endlessly, with a still first frame", async () => {
    const { still, animation } = await processBannerImage(await gif(3));
    const moving = await sharp(animation!).metadata();
    expect(moving).toMatchObject({
      format: "webp",
      width: 600,
      height: 500,
      pages: 3,
      loop: 50,
    });
    expect(moving.delay).toEqual([200, 200, 200]);
    expect((await sharp(still).metadata()).pages ?? 1).toBe(1);
  });
  it("makes a heavy GIF smaller instead of refusing it", async () => {
    const frames = await Promise.all(
      Array.from({ length: 12 }, () =>
        sharp({
          create: {
            width: 300,
            height: 250,
            channels: 3,
            background: "#808080",
            noise: { type: "gaussian", mean: 128, sigma: 60 },
          },
        })
          .png()
          .toBuffer(),
      ),
    );
    const heavy = await sharp(frames, { join: { animated: true } })
      .gif({ delay: frames.map(() => 100), effort: 1 })
      .toBuffer();
    const { animation } = await processBannerImage(heavy);
    expect(animation!.length).toBeLessThan(5 * 1024 * 1024);
    const { width, height, pages } = await sharp(animation!).metadata();
    expect(pages).toBe(12);
    expect(width! / height!).toBeCloseTo(1.2);
  }, 20_000);
  it("refuses other files and overlong animations", async () => {
    await expect(
      processBannerImage(
        Buffer.from(
          "<svg xmlns='http://www.w3.org/2000/svg' width='9' height='9'/>",
        ),
      ),
    ).rejects.toMatchObject({ code: "invalidFile" });
    await expect(
      processBannerImage(Buffer.from("GIF89a broken")),
    ).rejects.toMatchObject({ code: "invalidFile" });
    await expect(
      processBannerImage(Buffer.alloc(10 * 1024 * 1024 + 1)),
    ).rejects.toMatchObject({ code: "tooLarge" });
    await expect(
      processBannerImage(await gif(301, 4, 4)),
    ).rejects.toMatchObject({ code: "tooLarge" });
  });
  it("stops the movement within 30 seconds", () => {
    expect(playTimes([1000, 1000])).toBe(15);
    expect(playTimes([1000, 1000], 2)).toBe(2);
    expect(playTimes([40_000])).toBe(1);
    expect(playTimes([0, 0])).toBe(150);
  });
  it("accepts only names made by the server", () => {
    const id = "0b9c1d2e-0000-4000-8000-000000000001";
    expect(isBannerImage(id)).toBe(true);
    expect(isBannerImage(`${id}-a`)).toBe(true);
    for (const bad of ["", "../x", `${id}-still`, `${id}.webp`])
      expect(isBannerImage(bad)).toBe(false);
    expect(bannerImage(id)?.still).toBeNull();
    expect(bannerImage(`${id}-a`)?.still).toContain(`${id}-a-still.webp`);
    expect(bannerImage("")).toBeNull();
  });
});
