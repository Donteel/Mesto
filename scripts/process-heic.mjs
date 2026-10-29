import { readFile, stat } from "node:fs/promises";
import libheif from "libheif-js/wasm-bundle.js";
import sharp from "sharp";

// Run the HEVC decoder outside the web process. Only the primary still image
// is decoded; auxiliary depth/gain maps and other frames are not published.
try {
  const [input, output] = process.argv.slice(2);
  if (!input || !output) throw new Error("Missing paths");
  if ((await stat(input)).size > 25 * 1024 * 1024) process.exit(2);
  const decoder = new libheif.HeifDecoder();
  const images = decoder.decode(await readFile(input));
  const image = images.find((entry) => entry.is_primary());
  if (!image) process.exit(3);
  const width = image.get_width();
  const height = image.get_height();
  if (
    !width ||
    !height ||
    width > 8192 ||
    height > 8192 ||
    width * height > 50_000_000
  )
    process.exit(2);
  const pixels = await new Promise((resolve, reject) => {
    image.display(
      { data: new Uint8ClampedArray(width * height * 4), width, height },
      (result) => {
        if (result) resolve(result.data);
        else reject(new Error("Invalid HEIC"));
      },
    );
  });
  // libheif applies HEIF rotation/mirroring. Raw pixels carry no EXIF/GPS.
  await sharp(pixels, { raw: { width, height, channels: 4 } })
    .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82, effort: 4 })
    .toFile(output);
  for (const entry of images) entry.free();
} catch {
  process.exitCode = 3;
}
