import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  MAX_IMAGE_BYTES,
  processImage,
  readImageForm,
} from "../../src/features/uploads/images";
import { photoKind } from "../../src/features/uploads/photo-kind";

describe("safe image processing", () => {
  it("preserves portrait news photos without cropping or enlargement", async () => {
    for (const [width, height, expectedWidth, expectedHeight] of [
      [1200, 2400, 800, 1600],
      [240, 320, 240, 320],
    ]) {
      const bytes = await sharp({
        create: { width, height, channels: 3, background: "red" },
      })
        .png()
        .withMetadata()
        .toBuffer();
      const result = await processImage(bytes, "news");
      expect(result).toMatchObject({
        width: expectedWidth,
        height: expectedHeight,
      });
      expect((await sharp(result.bytes).metadata()).exif).toBeUndefined();
    }
  });
  it("orients, crops and re-encodes avatars without EXIF metadata", async () => {
    const jpeg = await sharp({
      create: { width: 800, height: 600, channels: 3, background: "red" },
    })
      .jpeg()
      .withMetadata({ orientation: 6 })
      .toBuffer();
    const result = await processImage(jpeg, "avatar");
    const metadata = await sharp(result.bytes).metadata();
    expect(metadata).toMatchObject({ format: "webp", width: 512, height: 512 });
    expect(metadata.exif).toBeUndefined();
    expect(metadata.orientation).toBeUndefined();
  });
  it("creates a bounded cover from PNG", async () => {
    const png = await sharp({
      create: { width: 2000, height: 1000, channels: 4, background: "blue" },
    })
      .png()
      .toBuffer();
    const result = await processImage(png, "cover");
    expect(result).toMatchObject({ width: 1600, height: 900 });
  });
  it("rejects SVG, corrupt and unknown files with the reason", async () => {
    await expect(
      processImage(
        Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
        "avatar",
      ),
    ).rejects.toThrow("unsupported");
    await expect(
      processImage(Buffer.from([255, 216, 255, 0]), "avatar"),
    ).rejects.toThrow("damaged");
    await expect(processImage(Buffer.alloc(0), "avatar")).rejects.toThrow(
      "damaged",
    );
  });
  it("accepts phone JPEGs with harmless slips but not a cut photo", async () => {
    const jpeg = await sharp({
      create: {
        width: 600,
        height: 400,
        channels: 3,
        background: "#888",
        noise: { type: "gaussian", mean: 128, sigma: 30 },
      },
    })
      .jpeg()
      .toBuffer();
    // Samsung cameras: wrong end of the spectral range in the scan header.
    const scan = jpeg.indexOf(Buffer.from([0xff, 0xda]));
    const samsung = Buffer.from(jpeg);
    samsung[scan + 2 + jpeg.readUInt16BE(scan + 2) - 2] = 0;
    // Editors: stray bytes between segments.
    const table = jpeg.indexOf(Buffer.from([0xff, 0xc0]));
    const stray = Buffer.concat([
      jpeg.subarray(0, table),
      Buffer.from([0, 0, 0]),
      jpeg.subarray(table),
    ]);
    for (const bytes of [samsung, stray])
      expect(await processImage(bytes, "work")).toMatchObject({
        width: 600,
        height: 400,
      });
    await expect(
      processImage(jpeg.subarray(0, jpeg.length / 2), "work"),
    ).rejects.toThrow("damaged");
  });
  it("reads AVIF and refuses an animation by name", async () => {
    const frame = sharp({
      create: { width: 60, height: 40, channels: 3, background: "red" },
    });
    const avif = await frame.clone().avif({ effort: 0 }).toBuffer();
    expect(photoKind(avif)).toBe("avif");
    expect((await processImage(avif, "work")).width).toBe(60);
    const frames = await Promise.all(
      ["red", "blue"].map((background) =>
        sharp({ create: { width: 60, height: 40, channels: 3, background } })
          .png()
          .toBuffer(),
      ),
    );
    const moving = await sharp(frames, { join: { animated: true } })
      .webp()
      .toBuffer();
    await expect(processImage(moving, "work")).rejects.toThrow("animated");
  });
  it("rejects oversized bytes and image dimensions", async () => {
    await expect(
      processImage(Buffer.alloc(MAX_IMAGE_BYTES + 1), "avatar"),
    ).rejects.toThrow("tooLarge");
    const huge = await sharp({
      create: { width: 9000, height: 6000, channels: 3, background: "red" },
    })
      .png({ compressionLevel: 1 })
      .toBuffer();
    await expect(processImage(huge, "avatar")).rejects.toThrow("tooManyPixels");
  });
});

describe("multipart request bounds", () => {
  it("rejects a declared oversized request before reading it", async () => {
    const request = new Request("http://localhost/api/images", {
      method: "POST",
      headers: {
        "content-type": "multipart/form-data; boundary=test",
        "content-length": String(MAX_IMAGE_BYTES * 2),
      },
    });
    await expect(readImageForm(request)).rejects.toThrow("tooLarge");
  });
  it("bounds chunked bodies even without content-length", async () => {
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(MAX_IMAGE_BYTES + 65537));
        controller.close();
      },
    });
    const request = new Request("http://localhost/api/images", {
      method: "POST",
      headers: { "content-type": "multipart/form-data; boundary=test" },
      body,
      duplex: "half",
    } as RequestInit);
    await expect(readImageForm(request)).rejects.toThrow("tooLarge");
  });
});
