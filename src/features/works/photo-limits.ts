export const MAX_WORK_PHOTO_BYTES = 25 * 1024 * 1024;
// "50 MP" phone cameras give up to 8192 x 6144. Same limit: process-heic.mjs.
export const MAX_WORK_PHOTO_PIXELS = 51_000_000;

// iOS/filesystem pickers can omit HEIC MIME. The server still verifies bytes.
export function workFileType(file: Pick<File, "name" | "type">) {
  if (file.type && file.type !== "application/octet-stream")
    return file.type.toLowerCase();
  if (/\.hei[cf]$/i.test(file.name))
    return /\.heif$/i.test(file.name) ? "image/heif" : "image/heic";
  return file.type;
}
