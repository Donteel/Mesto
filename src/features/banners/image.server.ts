import "server-only";
import { randomUUID } from "node:crypto";
import sharp, { type Metadata } from "sharp";
import { UploadError } from "@/features/uploads/images";
import { imageStorageClient } from "@/features/uploads/storage.server";
import { stillName } from "./presentation";

export const MAX_BANNER_IMAGE_BYTES = 10 * 1024 * 1024;
// 300x250, the usual web banner, at twice and four times its size.
const MOVING = { width: 600, height: 500 };
const STILL = { width: 1200, height: 1000 };
const MAX_STILL_PIXELS = 40_000_000;
// All frames together: what one conversion may hold in memory.
const MAX_MOVING_PIXELS = 60_000_000;
const MAX_FRAMES = 300;
// A heavy animation is made smaller step by step, to spare visitors' traffic.
const MOVING_STEPS = [
  { ...MOVING, quality: 70 },
  { width: 480, height: 400, quality: 55 },
  { width: 360, height: 300, quality: 45 },
];
const LIGHT_RESULT_BYTES = 2 * 1024 * 1024;
const MAX_RESULT_BYTES = 5 * 1024 * 1024;
// Like Google's rule for ads: movement stops after half a minute.
const MOVES_FOR_MS = 30_000;
const DAY_MS = 24 * 60 * 60 * 1000;
const BUCKET = "banner-images";

/** How often the whole animation is played; never endlessly. */
export function playTimes(delays: readonly number[], original = 0) {
  // Browsers play frames marked shorter than 20 ms at 100 ms.
  const length = delays.reduce((sum, ms) => sum + (ms < 20 ? 100 : ms), 0);
  const fits = Math.max(1, Math.floor(MOVES_FOR_MS / Math.max(1, length)));
  return original > 0 ? Math.min(original, fits) : fits;
}

export async function processBannerImage(bytes: Buffer) {
  if (!bytes.length || bytes.length > MAX_BANNER_IMAGE_BYTES)
    throw new UploadError("tooLarge", 413);
  let info: Metadata;
  try {
    info = await sharp(bytes, { limitInputPixels: false }).metadata();
  } catch {
    throw new UploadError("invalidFile", 415);
  }
  if (
    !["jpeg", "png", "webp", "gif"].includes(info.format ?? "") ||
    !info.width ||
    !info.height
  )
    throw new UploadError("invalidFile", 415);
  // Read without `animated`, so this is the size of one frame.
  const frame = info.width * info.height;
  const frames = info.pages ?? 1;
  const moving = frames > 1;
  if (
    frame > MAX_STILL_PIXELS ||
    (moving && (frames > MAX_FRAMES || frame * frames > MAX_MOVING_PIXELS))
  )
    throw new UploadError("tooLarge", 413);
  try {
    const still = await sharp(bytes, { limitInputPixels: MAX_STILL_PIXELS })
      .autoOrient()
      .resize({ ...(moving ? MOVING : STILL), fit: "cover" })
      .webp({ quality: 82, effort: 4 })
      .toBuffer();
    if (!moving) return { still, animation: null };
    const loop = playTimes(info.delay ?? [], info.loop);
    let animation: Buffer | null = null;
    for (const { quality, ...size } of MOVING_STEPS) {
      animation = await sharp(bytes, {
        animated: true,
        limitInputPixels: MAX_MOVING_PIXELS,
      })
        .resize({ ...size, fit: "cover" })
        .webp({ quality, effort: 2, loop })
        .toBuffer();
      if (animation.length <= LIGHT_RESULT_BYTES) break;
    }
    if (!animation || animation.length > MAX_RESULT_BYTES)
      throw new UploadError("tooLarge", 413);
    return { still, animation };
  } catch (error) {
    if (error instanceof UploadError) throw error;
    throw new UploadError("invalidFile", 400);
  }
}

/** Stores a ready picture and returns the name a banner keeps. */
export async function storeBannerImage(
  image: Awaited<ReturnType<typeof processBannerImage>>,
) {
  const id = randomUUID();
  const name = image.animation ? `${id}-a` : id;
  const files = image.animation
    ? ([
        [stillName(name), image.still],
        [name, image.animation],
      ] as const)
    : ([[name, image.still]] as const);
  const bucket = imageStorageClient().storage.from(BUCKET);
  for (const [file, bytes] of files) {
    const saved = await bucket.upload(`${file}.webp`, bytes, {
      contentType: "image/webp",
      // A stored file never changes under the same name.
      cacheControl: "31536000",
    });
    if (saved.error) {
      await bucket.remove(files.map(([item]) => `${item}.webp`));
      throw new Error("Unable to store the banner picture");
    }
  }
  return name;
}

/**
 * Removes files no banner uses any more. A new file has a day to be saved
 * with its banner. Never fails the action it follows.
 */
export async function cleanBannerImages(now = Date.now()) {
  try {
    const service = imageStorageClient();
    // Files first: one attached after this moment is then seen as used.
    const files = await service.storage.from(BUCKET).list("", {
      limit: 1000,
      sortBy: { column: "created_at", order: "asc" },
    });
    if (files.error || !files.data.length) return;
    const used = await service.from("site_banners").select("image_ru,image_he");
    if (used.error) return;
    const names = new Set(
      used.data.flatMap((row) => [row.image_ru, row.image_he]),
    );
    const unused = files.data
      .filter(
        (file) =>
          !names.has(file.name.replace(/(-still)?\.webp$/, "")) &&
          now - new Date(file.created_at ?? now).getTime() > DAY_MS,
      )
      .map((file) => file.name);
    if (unused.length) await service.storage.from(BUCKET).remove(unused);
  } catch {
    console.warn("Banner picture cleanup unavailable");
  }
}
