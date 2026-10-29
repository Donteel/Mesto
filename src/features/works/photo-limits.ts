export const MAX_WORK_PHOTO_BYTES = 25 * 1024 * 1024;
export const MAX_WORK_PHOTO_PIXELS = 50_000_000;
export const WORK_PHOTO_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
];
export const isWorkPhoto = (mime: string) => WORK_PHOTO_TYPES.includes(mime);

// iOS/filesystem pickers can omit HEIC MIME. The server still verifies bytes.
export function workFileType(file: Pick<File, "name" | "type">) {
  if (file.type && file.type !== "application/octet-stream")
    return file.type.toLowerCase();
  if (/\.hei[cf]$/i.test(file.name))
    return /\.heif$/i.test(file.name) ? "image/heif" : "image/heic";
  return file.type;
}
