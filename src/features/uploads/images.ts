import sharp from "sharp";
import { avatarCropSchema, type AvatarCrop } from "../profiles/avatar-crop";
import {
  MAX_WORK_PHOTO_BYTES,
  MAX_WORK_PHOTO_PIXELS,
} from "../works/photo-limits";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_NEWS_IMAGE_BYTES = 10 * 1024 * 1024;
export type ImageKind = "avatar" | "cover" | "work" | "news";

export class UploadError extends Error {
  constructor(
    public readonly code: "invalidFile" | "tooLarge",
    public readonly status: number,
  ) {
    super(code);
  }
}

export async function readImageForm(
  request: Request,
  maxFileBytes = MAX_IMAGE_BYTES,
): Promise<FormData> {
  const MAX_MULTIPART_BYTES = maxFileBytes + 64 * 1024;
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("multipart/form-data;"))
    throw new UploadError("invalidFile", 400);
  const length = request.headers.get("content-length");
  if (length && (!/^\d+$/.test(length) || Number(length) > MAX_MULTIPART_BYTES))
    throw new UploadError("tooLarge", 413);
  if (!request.body) throw new UploadError("invalidFile", 400);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_MULTIPART_BYTES) {
        await reader.cancel();
        throw new UploadError("tooLarge", 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  try {
    const bytes = new Uint8Array(Buffer.concat(chunks)).buffer;
    return await new Response(bytes, {
      headers: { "content-type": contentType },
    }).formData();
  } catch {
    throw new UploadError("invalidFile", 400);
  }
}

export async function processImage(
  bytes: Buffer,
  mime: string,
  kind: ImageKind,
  crop?: AvatarCrop,
) {
  if (
    crop &&
    ((kind !== "avatar" && kind !== "cover") ||
      !avatarCropSchema.safeParse(crop).success)
  )
    throw new UploadError("invalidFile", 400);
  const maxPixels = kind === "work" ? MAX_WORK_PHOTO_PIXELS : 20_000_000;
  if (
    !bytes.length ||
    bytes.length >
      (kind === "work"
        ? MAX_WORK_PHOTO_BYTES
        : kind === "news"
          ? MAX_NEWS_IMAGE_BYTES
          : MAX_IMAGE_BYTES)
  )
    throw new UploadError("tooLarge", 413);
  const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const png = bytes
    .subarray(0, 8)
    .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const webp =
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP";
  if (
    !(
      (jpeg && mime === "image/jpeg") ||
      (png && mime === "image/png") ||
      (webp && mime === "image/webp")
    )
  )
    throw new UploadError("invalidFile", 415);
  try {
    const image = sharp(bytes, {
      limitInputPixels: maxPixels,
      failOn: "warning",
      sequentialRead: true,
    });
    const metadata = await image.metadata();
    if (
      !metadata.width ||
      !metadata.height ||
      !["jpeg", "png", "webp"].includes(metadata.format ?? "") ||
      (metadata.pages ?? 1) > 1
    )
      throw new UploadError("invalidFile", 415);
    if (
      metadata.width > (kind === "work" ? 8192 : 8000) ||
      metadata.height > (kind === "work" ? 8192 : 8000) ||
      metadata.width * metadata.height > maxPixels
    )
      throw new UploadError("tooLarge", 413);
    const [width, height] =
      kind === "avatar"
        ? [512, 512]
        : kind === "work" || kind === "news"
          ? [1600, 1600]
          : [1600, 900];
    let oriented = image.autoOrient();
    if (crop) {
      const swapped = [5, 6, 7, 8].includes(metadata.orientation ?? 1);
      const sourceWidth = swapped ? metadata.height : metadata.width;
      const sourceHeight = swapped ? metadata.width : metadata.height;
      const cropWidth = Math.round(crop.width * sourceWidth);
      const cropHeight = Math.round(crop.height * sourceHeight);
      const aspect = kind === "cover" ? 16 / 9 : 1;
      if (
        Math.abs(cropWidth - cropHeight * aspect) > Math.max(1, aspect) ||
        cropWidth < 1 ||
        cropHeight < 1
      )
        throw new UploadError("invalidFile", 400);
      const left = Math.min(
        Math.round(crop.x * sourceWidth),
        sourceWidth - cropWidth,
      );
      const top = Math.min(
        Math.round(crop.y * sourceHeight),
        sourceHeight - cropHeight,
      );
      oriented = oriented.extract({
        left,
        top,
        width: cropWidth,
        height: cropHeight,
      });
    }
    const output = await oriented
      .resize(
        width,
        height,
        kind === "work" || kind === "news"
          ? { fit: "inside", withoutEnlargement: true }
          : { fit: "cover" },
      )
      .webp({ quality: 82, effort: 4 })
      .toBuffer({ resolveWithObject: true });
    if (output.data.length > MAX_IMAGE_BYTES)
      throw new UploadError("tooLarge", 413);
    return {
      bytes: output.data,
      width: output.info.width,
      height: output.info.height,
    };
  } catch (error) {
    if (error instanceof UploadError) throw error;
    throw new UploadError("invalidFile", 400);
  }
}
