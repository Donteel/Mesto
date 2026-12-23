export type PhotoKind = "jpeg" | "png" | "webp" | "heic" | "avif";

/**
 * Reads the real format from the first bytes. Phones and messengers often save
 * a photo under another name (WebP or HEIC as .jpg) or send no type at all, so
 * the declared type says nothing about whether the photo can be read.
 */
export function photoKind(bytes: Uint8Array): PhotoKind | null {
  const text = (from: number, to: number) =>
    String.fromCharCode(...bytes.subarray(from, to));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return "jpeg";
  if (text(0, 8) === "\x89PNG\r\n\x1a\n") return "png";
  if (text(0, 4) === "RIFF" && text(8, 12) === "WEBP") return "webp";
  if (text(4, 8) !== "ftyp" || bytes.length < 16) return null;
  const end = Math.min(
    ((bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]) >>> 0,
    bytes.length,
    128,
  );
  const brands = [text(8, 12)];
  for (let at = 16; at + 4 <= end; at += 4) brands.push(text(at, at + 4));
  if (brands.some((brand) => ["avif", "avis"].includes(brand))) return "avif";
  // "mif1" alone is a still HEIF picture; videos carry other brands.
  return brands.some((brand) => /^(he[iv][a-z]|mif1)$/.test(brand))
    ? "heic"
    : null;
}
