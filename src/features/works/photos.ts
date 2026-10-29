import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, writeFile, readFile, stat, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, dirname, basename } from "node:path";
import sharp from "sharp";
import { processImage, UploadError, MAX_IMAGE_BYTES } from "../uploads/images";
import { MAX_WORK_PHOTO_BYTES, isWorkPhoto } from "./photo-limits";
import { isProcessingUnavailable } from "../uploads/process-errors";

const execute = promisify(execFile);
export async function processWorkPhoto(bytes: Buffer, mime: string) {
  if (!bytes.length || bytes.length > MAX_WORK_PHOTO_BYTES)
    throw new UploadError("tooLarge", 413);
  if (!isWorkPhoto(mime)) throw new UploadError("invalidFile", 415);
  if (!["image/heic", "image/heif"].includes(mime))
    return processImage(bytes, mime, "work");
  if (bytes.length < 16) throw new UploadError("invalidFile", 415);
  const boxSize = bytes.readUInt32BE(0);
  const brands = [bytes.toString("ascii", 8, 12)];
  for (
    let offset = 16;
    offset + 4 <= Math.min(boxSize, bytes.length, 128);
    offset += 4
  )
    brands.push(bytes.toString("ascii", offset, offset + 4));
  if (
    bytes.toString("ascii", 4, 8) !== "ftyp" ||
    boxSize < 16 ||
    boxSize > bytes.length ||
    !brands.some((brand) => ["heic", "heix", "hevc", "hevx"].includes(brand))
  )
    throw new UploadError("invalidFile", 415);
  const directory = await mkdtemp(join(tmpdir(), "mesto-photo-"));
  try {
    const input = join(directory, "input.heic");
    const output = join(directory, "output.webp");
    await writeFile(input, bytes);
    await execute(
      process.execPath,
      [
        "--max-old-space-size=192",
        join(process.cwd(), "scripts/process-heic.mjs"),
        input,
        output,
      ],
      {
        windowsHide: true,
        timeout: 30_000,
        maxBuffer: 64 * 1024,
      },
    );
    if ((await stat(output)).size > MAX_IMAGE_BYTES)
      throw new UploadError("tooLarge", 413);
    const data = await readFile(output);
    const metadata = await sharp(data).metadata();
    if (
      !metadata.width ||
      !metadata.height ||
      metadata.width > 1600 ||
      metadata.height > 1600 ||
      metadata.format !== "webp"
    )
      throw new UploadError("invalidFile", 415);
    return { bytes: data, width: metadata.width, height: metadata.height };
  } catch (error) {
    if (error instanceof UploadError) throw error;
    if (isProcessingUnavailable(error))
      throw new Error("Photo processing temporarily unavailable");
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 2
    )
      throw new UploadError("tooLarge", 413);
    throw new UploadError("invalidFile", 415);
  } finally {
    const target = resolve(directory);
    if (
      dirname(target) === resolve(tmpdir()) &&
      basename(target).startsWith("mesto-photo-")
    )
      await rm(target, { recursive: true, force: true });
  }
}
