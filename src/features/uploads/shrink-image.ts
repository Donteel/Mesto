"use client";

const LIMIT = 5 * 1024 * 1024;
const DIRECT = ["image/jpeg", "image/png", "image/webp"];
const MAX_SIDE = 2560;

const isHeic = (file: File) =>
  ["image/heic", "image/heif"].includes(file.type) ||
  /\.hei[cf]$/i.test(file.name);

/**
 * Phone photos are often over 5 MB or HEIC. Re-encode them in the browser as
 * a JPEG (longest side 2560 px) so they fit the profile photo limit. Returns
 * null when the file is not an image the browser can read.
 */
export async function shrinkImage(file: File): Promise<File | null> {
  const direct = DIRECT.includes(file.type);
  if (direct && file.size <= LIMIT) return file;
  if (!direct && !isHeic(file)) return null;
  try {
    const bitmap = await createImageBitmap(file, {
      imageOrientation: "from-image",
    });
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas
      .getContext("2d")
      ?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.88),
    );
    if (!blob || blob.size > LIMIT) return null;
    const name = file.name.replace(/\.[^.]+$/, "") || "photo";
    return new File([blob], `${name}.jpg`, { type: "image/jpeg" });
  } catch {
    return null;
  }
}

export const imageAccept =
  "image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif";
