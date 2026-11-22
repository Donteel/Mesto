import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  MAX_IMAGE_BYTES,
  processImage,
  readImageForm,
} from "../../src/features/uploads/images";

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
      const result = await processImage(bytes, "image/png", "news");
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
    const result = await processImage(jpeg, "image/jpeg", "avatar");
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
    const result = await processImage(png, "image/png", "cover");
    expect(result).toMatchObject({ width: 1600, height: 900 });
  });
  it("rejects fake MIME, SVG and corrupt files", async () => {
    const png = await sharp({
      create: { width: 10, height: 10, channels: 3, background: "red" },
    })
      .png()
      .toBuffer();
    await expect(processImage(png, "image/jpeg", "avatar")).rejects.toThrow();
    await expect(
      processImage(
        Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
        "image/svg+xml",
        "avatar",
      ),
    ).rejects.toThrow();
    await expect(
      processImage(Buffer.from([255, 216, 255, 0]), "image/jpeg", "avatar"),
    ).rejects.toThrow();
  });
  it("rejects oversized bytes and image dimensions", async () => {
    await expect(
      processImage(Buffer.alloc(MAX_IMAGE_BYTES + 1), "image/png", "avatar"),
    ).rejects.toThrow();
    const wide = await sharp({
      create: { width: 8001, height: 1, channels: 3, background: "red" },
    })
      .png()
      .toBuffer();
    await expect(processImage(wide, "image/png", "avatar")).rejects.toThrow();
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
