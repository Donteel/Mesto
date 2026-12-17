import sharp from "sharp";
import { expect, it } from "vitest";
import {
  avatarCrop,
  avatarCropSchema,
  transformAvatar,
} from "../../src/features/profiles/avatar-crop";
import { processImage } from "../../src/features/uploads/images";

it("uses a 16:9 frame for covers and keeps the pinch center fixed", () => {
  expect(avatarCrop(1600, 1600, 1, 0, 0, 16 / 9)).toEqual({
    x: 0,
    y: 0.21875,
    width: 1,
    height: 0.5625,
  });
  expect(avatarCrop(1600, 1600, 1, 0, -1, 16 / 9)).toEqual({
    x: 0,
    y: 0.4375,
    width: 1,
    height: 0.5625,
  });
  expect(
    transformAvatar(
      1600,
      1600,
      320,
      { zoom: 1, panX: 0, panY: 0 },
      { x: 160, y: 90 },
      { x: 160, y: 90 },
      2,
      16 / 9,
    ),
  ).toEqual({ zoom: 2, panX: 0, panY: 0 });
});

it("saves the selected top or bottom 16:9 cover instead of the automatic center", async () => {
  const pixels = Buffer.alloc(1600 * 1800 * 3);
  for (let y = 0; y < 1800; y++)
    for (let x = 0; x < 1600; x++)
      pixels[(y * 1600 + x) * 3 + (y < 900 ? 0 : 2)] = 255;
  const png = await sharp(pixels, {
    raw: { width: 1600, height: 1800, channels: 3 },
  })
    .png()
    .toBuffer();
  for (const [y, channel] of [
    [0, 0],
    [0.5, 2],
  ] as const) {
    const result = await processImage(png, "image/png", "cover", {
      x: 0,
      y,
      width: 1,
      height: 0.5,
    });
    expect(result).toMatchObject({ width: 1600, height: 900 });
    expect(
      (await sharp(result.bytes).stats()).channels[channel].mean,
    ).toBeGreaterThan(240);
  }
});

it("pans directly with a finger and zooms around the pinch center without jumping", () => {
  const view = { zoom: 1, panX: 0, panY: 0 };
  expect(
    transformAvatar(
      800,
      400,
      200,
      view,
      { x: 100, y: 100 },
      { x: 150, y: 100 },
      1,
    ),
  ).toEqual({ zoom: 1, panX: 0.5, panY: 0 });
  expect(
    transformAvatar(
      800,
      400,
      200,
      view,
      { x: 100, y: 100 },
      { x: 100, y: 100 },
      2,
    ),
  ).toEqual({ zoom: 2, panX: 0, panY: 0 });
  const anchored = transformAvatar(
    800,
    400,
    200,
    view,
    { x: 0, y: 0 },
    { x: 0, y: 0 },
    2,
  );
  expect(anchored.panX).toBeCloseTo(1 / 3);
  expect(anchored.panY).toBe(1);
  expect(
    transformAvatar(
      800,
      400,
      200,
      view,
      { x: 0, y: 0 },
      { x: 9999, y: -9999 },
      99,
    ),
  ).toEqual({ zoom: 3, panX: 1, panY: -1 });
});

it("keeps crop inside landscape and portrait photos when panning to either edge", () => {
  expect(avatarCrop(1200, 600, 1, 1, 0)).toEqual({
    x: 0,
    y: 0,
    width: 0.5,
    height: 1,
  });
  expect(avatarCrop(1200, 600, 1, -1, 0)).toEqual({
    x: 0.5,
    y: 0,
    width: 0.5,
    height: 1,
  });
  expect(avatarCrop(600, 1200, 2, 0, -1)).toEqual({
    x: 0.25,
    y: 0.75,
    width: 0.5,
    height: 0.25,
  });
});

it("rejects out-of-image and non-finite crop coordinates", () => {
  for (const crop of [
    { x: -0.1, y: 0, width: 1, height: 1 },
    { x: 0.5, y: 0, width: 1, height: 1 },
    { x: 0, y: 0, width: 0, height: 1 },
    { x: NaN, y: 0, width: 1, height: 1 },
  ])
    expect(avatarCropSchema.safeParse(crop).success).toBe(false);
});

it("saves the selected left or right half rather than the automatic center crop", async () => {
  const pixels = Buffer.alloc(800 * 400 * 3);
  for (let y = 0; y < 400; y++)
    for (let x = 0; x < 800; x++)
      pixels[(y * 800 + x) * 3 + (x < 400 ? 0 : 2)] = 255;
  const png = await sharp(pixels, {
    raw: { width: 800, height: 400, channels: 3 },
  })
    .png()
    .toBuffer();
  for (const [x, dominant] of [
    [0, 0],
    [0.5, 2],
  ] as const) {
    const result = await processImage(png, "image/png", "avatar", {
      x,
      y: 0,
      width: 0.5,
      height: 1,
    });
    const stats = await sharp(result.bytes).stats();
    expect(stats.channels[dominant].mean).toBeGreaterThan(240);
    expect(stats.channels[dominant === 0 ? 2 : 0].mean).toBeLessThan(15);
    expect(result).toMatchObject({ width: 512, height: 512 });
  }
});

it("rejects non-square avatar crops and non-16:9 cover crops", async () => {
  const png = await sharp({
    create: { width: 800, height: 400, channels: 3, background: "red" },
  })
    .png()
    .toBuffer();
  await expect(
    processImage(png, "image/png", "avatar", {
      x: 0,
      y: 0,
      width: 1,
      height: 1,
    }),
  ).rejects.toThrow("invalidFile");
  await expect(
    processImage(png, "image/png", "cover", {
      x: 0,
      y: 0,
      width: 0.5,
      height: 1,
    }),
  ).rejects.toThrow("invalidFile");
});

it("accepts edge crops at half-pixel boundaries on odd-sized photos", async () => {
  const png = await sharp({
    create: { width: 801, height: 401, channels: 3, background: "red" },
  })
    .png()
    .toBuffer();
  const result = await processImage(
    png,
    "image/png",
    "avatar",
    avatarCrop(801, 401, 2, -1, -1),
  );
  expect(result.width).toBe(512);
});

it("applies EXIF orientation before interpreting the selected crop", async () => {
  const pixels = Buffer.alloc(800 * 400 * 3);
  for (let y = 0; y < 400; y++)
    for (let x = 0; x < 800; x++)
      pixels[(y * 800 + x) * 3 + (x < 400 ? 0 : 2)] = 255;
  const jpeg = await sharp(pixels, {
    raw: { width: 800, height: 400, channels: 3 },
  })
    .jpeg()
    .withMetadata({ orientation: 6 })
    .toBuffer();
  const result = await processImage(jpeg, "image/jpeg", "avatar", {
    x: 0,
    y: 0.5,
    width: 1,
    height: 0.5,
  });
  const stats = await sharp(result.bytes).stats();
  expect(stats.channels[2].mean).toBeGreaterThan(240);
  expect(stats.channels[0].mean).toBeLessThan(15);
  expect((await sharp(result.bytes).metadata()).orientation).toBeUndefined();
});

it("keeps full-height cover frames valid on images wider than 16:9", async () => {
  const width = 1774;
  const height = 887;
  const wide = await sharp({
    create: { width, height, channels: 3, background: "#4b7bb5" },
  })
    .png()
    .toBuffer();
  for (const zoom of [1, 1.3, 2, 3])
    for (const pan of [-1, -0.4, 0, 0.37, 1]) {
      const crop = avatarCrop(width, height, zoom, pan, pan, 16 / 9);
      expect(avatarCropSchema.safeParse(crop).success).toBe(true);
    }
  const result = await processImage(
    wide,
    "image/png",
    "cover",
    avatarCrop(width, height, 1, 0, 0, 16 / 9),
  );
  expect([result.width, result.height]).toEqual([1600, 900]);
});
