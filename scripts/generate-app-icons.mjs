import sharp from "sharp";
import { fileURLToPath } from "node:url";
import { readFile, writeFile } from "node:fs/promises";

// A single vector silhouette is shared with the header's CSS mask.
const source = await readFile(
  new URL("../public/icons/mesto-mark.svg", import.meta.url),
  "utf8",
);
const shapes = source
  .replace(/<svg[^>]*>|<\/svg>/g, "")
  .replaceAll('fill="currentColor"', 'fill="inherit"');
function icon(ink, background, width = 76) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="${background}"/><g fill="${ink}" transform="translate(${(100 - width) / 2} ${(100 - (width * 64) / 96) / 2}) scale(${width / 96})">${shapes}</g></svg>`;
}
const light = icon("#27272a", "#f4f4f1");
const dark = icon("#f4f4f1", "#27272a");
await writeFile(new URL("../public/icons/mesto.svg", import.meta.url), light);
for (const [mode, svg] of [
  ["light", light],
  ["dark", dark],
]) {
  await writeFile(
    new URL(`../public/icons/favicon-${mode}.svg`, import.meta.url),
    svg,
  );
}
for (const [name, size] of [
  ["favicon-32", 32],
  ["icon-192", 192],
  ["icon-512", 512],
  ["icon-maskable-512", 512],
  ["apple-touch-icon", 180],
]) {
  // Maskable icons keep the whole mark within the central 80% safe circle.
  const svg =
    name === "icon-maskable-512"
      ? icon("#27272a", "#f4f4f1", 62).replace('rx="22"', 'rx="0"')
      : light.replace('rx="22"', 'rx="0"');
  await sharp(Buffer.from(svg))
    .resize(size, size)
    .png()
    .toFile(
      fileURLToPath(new URL(`../public/icons/${name}.png`, import.meta.url)),
    );
}
