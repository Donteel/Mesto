import "server-only";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, readFile, writeFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, dirname, basename } from "node:path";
import sharp from "sharp";
import { UploadError } from "@/features/uploads/images";
import { MAX_VIDEO_BYTES, MAX_VIDEO_SECONDS } from "./schema";
import { isProcessingUnavailable } from "../uploads/process-errors";

const execute = promisify(execFile);
const formats = "mov,mp4,m4a,3gp,3g2,mj2,matroska,webm";
type Probe = {
  streams?: {
    codec_type?: string;
    codec_name?: string;
    width?: number;
    height?: number;
    duration?: string;
  }[];
  format?: { duration?: string };
};
async function probe(path: string, mov = false): Promise<Probe> {
  const result = await execute(
    process.env.FFPROBE_PATH || "ffprobe",
    [
      "-v",
      "error",
      "-max_alloc",
      "67108864",
      "-protocol_whitelist",
      "file",
      "-format_whitelist",
      formats,
      ...(mov ? ["-enable_drefs", "0", "-use_absolute_path", "0"] : []),
      "-show_streams",
      "-show_format",
      "-of",
      "json",
      path,
    ],
    { windowsHide: true, timeout: 10_000, maxBuffer: 1024 * 1024 },
  );
  return JSON.parse(result.stdout) as Probe;
}

export async function processVideo(bytes: Buffer, mime: string) {
  if (!bytes.length || bytes.length > MAX_VIDEO_BYTES)
    throw new UploadError("tooLarge", 413);
  const mov = bytes.toString("ascii", 4, 8) === "ftyp";
  const webm = bytes
    .subarray(0, 4)
    .equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
  if (
    !(mov && ["video/mp4", "video/quicktime"].includes(mime)) &&
    !(webm && mime === "video/webm")
  )
    throw new UploadError("invalidFile", 415);
  const directory = await mkdtemp(join(tmpdir(), "mesto-work-"));
  try {
    const input = join(directory, "input.bin");
    const output = join(directory, "output.mp4");
    const posterPath = join(directory, "poster.png");
    await writeFile(input, bytes);
    const source = await probe(input, mov);
    const video = source.streams?.find(
      (stream) => stream.codec_type === "video",
    );
    const duration = Number(source.format?.duration ?? video?.duration);
    if (
      !video ||
      !["h264", "hevc", "vp8", "vp9", "av1"].includes(video.codec_name ?? "") ||
      !video.width ||
      !video.height ||
      !Number.isFinite(duration) ||
      duration < 0.1
    )
      throw new UploadError("invalidFile", 415);
    if (
      duration > MAX_VIDEO_SECONDS ||
      video.width > 4096 ||
      video.height > 4096 ||
      video.width * video.height > 9_000_000
    )
      throw new UploadError("tooLarge", 413);
    await execute(
      process.env.FFMPEG_PATH || "ffmpeg",
      [
        "-hide_banner",
        "-v",
        "error",
        "-nostdin",
        "-y",
        "-max_alloc",
        "67108864",
        "-threads",
        "2",
        "-protocol_whitelist",
        "file",
        "-format_whitelist",
        formats,
        ...(mov ? ["-enable_drefs", "0", "-use_absolute_path", "0"] : []),
        "-i",
        input,
        "-map",
        "0:v:0",
        "-map",
        "0:a:0?",
        "-map_metadata",
        "-1",
        "-map_metadata:s",
        "-1",
        "-map_chapters",
        "-1",
        "-vf",
        "scale='min(1280,iw)':'min(1280,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2",
        "-r",
        "30",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "25",
        "-pix_fmt",
        "yuv420p",
        "-threads",
        "2",
        "-c:a",
        "aac",
        "-b:a",
        "96k",
        "-ac",
        "2",
        "-t",
        "60.5",
        "-movflags",
        "+faststart",
        "-fs",
        String(MAX_VIDEO_BYTES + 1),
        output,
      ],
      { windowsHide: true, timeout: 45_000, maxBuffer: 1024 * 1024 },
    );
    if ((await stat(output)).size > MAX_VIDEO_BYTES)
      throw new UploadError("tooLarge", 413);
    const result = await probe(output, true);
    const encoded = result.streams?.find(
      (stream) => stream.codec_type === "video",
    );
    const encodedDuration = Number(result.format?.duration);
    const data = await readFile(output);
    if (
      !encoded?.width ||
      !encoded.height ||
      encoded.width > 1280 ||
      encoded.height > 1280 ||
      !Number.isFinite(encodedDuration) ||
      encodedDuration > 60.5 ||
      encodedDuration + 0.25 < duration ||
      data.length > MAX_VIDEO_BYTES
    )
      throw new UploadError("tooLarge", 413);
    await execute(
      process.env.FFMPEG_PATH || "ffmpeg",
      [
        "-hide_banner",
        "-v",
        "error",
        "-nostdin",
        "-y",
        "-threads",
        "1",
        "-i",
        output,
        "-frames:v",
        "1",
        "-update",
        "1",
        posterPath,
      ],
      { windowsHide: true, timeout: 10_000, maxBuffer: 1024 * 1024 },
    );
    const poster = await sharp(await readFile(posterPath))
      .resize(960, 960, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
    return {
      bytes: data,
      poster,
      width: encoded.width,
      height: encoded.height,
      duration: encodedDuration,
    };
  } catch (error) {
    if (error instanceof UploadError) throw error;
    if (isProcessingUnavailable(error))
      throw new Error("Video processing temporarily unavailable");
    throw new UploadError("invalidFile", 400);
  } finally {
    const target = resolve(directory);
    if (
      dirname(target) === resolve(tmpdir()) &&
      basename(target).startsWith("mesto-work-")
    )
      await rm(target, { recursive: true, force: true });
  }
}
