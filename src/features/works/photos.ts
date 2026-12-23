import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, writeFile, readFile, stat, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, dirname, basename } from "node:path";
import sharp from "sharp";
import {
  processImage,
  refusePhoto,
  UploadError,
  MAX_IMAGE_BYTES,
} from "../uploads/images";
import { photoKind } from "../uploads/photo-kind";
import { MAX_WORK_PHOTO_BYTES } from "./photo-limits";
import { isProcessingUnavailable } from "../uploads/process-errors";

const execute = promisify(execFile);
export async function processWorkPhoto(bytes: Buffer) {
  if (bytes.length > MAX_WORK_PHOTO_BYTES) throw refusePhoto("tooLarge", bytes);
  if (photoKind(bytes) !== "heic") return processImage(bytes, "work");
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
      throw refusePhoto("tooLarge", bytes);
    const data = await readFile(output);
    const metadata = await sharp(data).metadata();
    if (
      !metadata.width ||
      !metadata.height ||
      metadata.width > 1600 ||
      metadata.height > 1600 ||
      metadata.format !== "webp"
    )
      throw refusePhoto("damaged", bytes);
    return { bytes: data, width: metadata.width, height: metadata.height };
  } catch (error) {
    if (error instanceof UploadError) throw error;
    // A decoder that ran out of time or memory was stopped by a signal.
    if (
      isProcessingUnavailable(error) ||
      (error instanceof Error && "signal" in error && error.signal)
    )
      throw new Error("Photo processing temporarily unavailable");
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 2
    )
      throw refusePhoto("tooManyPixels", bytes);
    throw refusePhoto("damaged", bytes, error);
  } finally {
    const target = resolve(directory);
    if (
      dirname(target) === resolve(tmpdir()) &&
      basename(target).startsWith("mesto-photo-")
    )
      await rm(target, { recursive: true, force: true });
  }
}
