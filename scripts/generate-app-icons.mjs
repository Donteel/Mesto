import sharp from "sharp";
import { fileURLToPath } from "node:url";

// Reuse the four shapes and palette of the site header's existing Mesto mark.
const source = new URL("../public/icons/mesto.svg", import.meta.url);
for (const [name, size] of [
  ["icon-192", 192],
  ["icon-512", 512],
  ["icon-maskable-512", 512],
  ["apple-touch-icon", 180],
]) {
  await sharp(fileURLToPath(source))
    .resize(size, size)
    .png()
    .toFile(
      fileURLToPath(new URL(`../public/icons/${name}.png`, import.meta.url)),
    );
}
