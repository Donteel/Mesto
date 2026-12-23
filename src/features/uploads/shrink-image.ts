"use client";

import { MAX_WORK_PHOTO_BYTES } from "../works/photo-limits";
import type { PhotoErrorCode } from "./messages";
import { photoKind, type PhotoKind } from "./photo-kind";

const LIMIT = 5 * 1024 * 1024;
const MAX_SIDE = 2560;
const BUSY_RETRIES = 5;
const BUSY_WAIT_MS = 1500;

export type PreparedPhoto =
  | { file: File; error?: undefined }
  | {
      file?: undefined;
      error: PhotoErrorCode | "tooLarge" | "busy" | "unavailable";
    };

const rename = (file: File, extension: string) =>
  (file.name.replace(/\.[^.]+$/, "") || "photo") + extension;

/** The photo itself when it is small enough, else a JPEG made by the browser. */
async function inBrowser(file: File, kind: PhotoKind): Promise<File | null> {
  try {
    const bitmap = await createImageBitmap(file, {
      imageOrientation: "from-image",
    });
    const side = Math.max(bitmap.width, bitmap.height);
    if (
      (kind === "jpeg" || kind === "png" || kind === "webp") &&
      file.size <= LIMIT &&
      side <= 8000
    ) {
      bitmap.close();
      const type = `image/${kind}`;
      return file.type === type ? file : new File([file], file.name, { type });
    }
    const scale = Math.min(1, MAX_SIDE / side);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) return null;
    // JPEG has no transparency; without this a clear background turns black.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.88),
    );
    if (!blob || blob.size > LIMIT) return null;
    return new File([blob], rename(file, ".jpg"), { type: "image/jpeg" });
  } catch {
    return null;
  }
}

/** Chrome and Firefox cannot open HEIC, so the server makes the picture. */
async function onServer(file: File): Promise<PreparedPhoto> {
  try {
    for (let attempt = 0; ; attempt++) {
      const body = new FormData();
      body.set("file", file);
      const response = await fetch("/api/images/convert", {
        method: "POST",
        body,
      });
      if (response.ok)
        return {
          file: new File([await response.blob()], rename(file, ".webp"), {
            type: "image/webp",
          }),
        };
      if (response.status !== 429 || attempt >= BUSY_RETRIES) {
        const data = await response.json().catch(() => ({}));
        return { error: data.error ?? "unavailable" };
      }
      await new Promise((resolve) => setTimeout(resolve, BUSY_WAIT_MS));
    }
  } catch {
    return { error: "unavailable" };
  }
}

/**
 * Makes a chosen photo fit for upload: phone photos are often over 5 MB, HEIC,
 * or saved with a wrong type. With `raw`, the endpoint itself reads every
 * format up to 25 MB, so a photo this browser cannot open is sent as it is.
 */
export async function preparePhoto(
  file: File,
  { raw = false } = {},
): Promise<PreparedPhoto> {
  let kind: PhotoKind | null;
  try {
    // A cloud photo that is not on the phone yet is empty or cannot be read.
    if (!file.size) return { error: "damaged" };
    kind = photoKind(new Uint8Array(await file.slice(0, 128).arrayBuffer()));
  } catch {
    return { error: "damaged" };
  }
  if (!kind) return { error: "unsupported" };
  const ready = await inBrowser(file, kind);
  if (ready) return { file: ready };
  if (file.size > MAX_WORK_PHOTO_BYTES) return { error: "tooLarge" };
  if (raw) return { file };
  if (kind === "heic" || kind === "avif" || file.size > LIMIT)
    return onServer(file);
  // The server reads some files with small defects that browsers refuse.
  return { file: new File([file], file.name, { type: `image/${kind}` }) };
}

export const imageAccept =
  "image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif,.heic,.heif";
