import { z } from "zod";

export const avatarCropSchema = z
  .object({
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
    width: z.number().positive().max(1),
    height: z.number().positive().max(1),
  })
  .strict()
  .refine(
    (crop) =>
      crop.x + crop.width <= 1 + 1e-9 && crop.y + crop.height <= 1 + 1e-9,
  );

export type AvatarCrop = z.infer<typeof avatarCropSchema>;

export type AvatarView = { zoom: number; panX: number; panY: number };
export type AvatarPoint = { x: number; y: number };

export function transformAvatar(
  width: number,
  height: number,
  frame: number,
  view: AvatarView,
  start: AvatarPoint,
  end: AvatarPoint,
  nextZoom: number,
  aspect = 1,
): AvatarView {
  const zoom = Math.min(3, Math.max(1, nextZoom));
  const oldSide = Math.min(width, height * aspect) / view.zoom;
  const nextSide = Math.min(width, height * aspect) / zoom;
  const nextHeight = nextSide / aspect;
  const crop = avatarCrop(
    width,
    height,
    view.zoom,
    view.panX,
    view.panY,
    aspect,
  );
  const left =
    crop.x * width + (start.x / frame) * oldSide - (end.x / frame) * nextSide;
  const top =
    crop.y * height + (start.y / frame) * oldSide - (end.y / frame) * nextSide;
  const clamp = (value: number) => Math.max(-1, Math.min(1, value));
  return {
    zoom,
    panX: width > nextSide ? clamp(1 - (2 * left) / (width - nextSide)) : 0,
    panY:
      height > nextHeight ? clamp(1 - (2 * top) / (height - nextHeight)) : 0,
  };
}

export function avatarCrop(
  width: number,
  height: number,
  zoom: number,
  panX: number,
  panY: number,
  aspect = 1,
): AvatarCrop {
  const cropWidth =
    Math.min(width, height * aspect) / Math.min(3, Math.max(1, zoom));
  const cropHeight = cropWidth / aspect;
  // Floating point can leave a full-height frame at 1.0000000000000002 or a
  // tiny negative offset (wide covers); keep every value inside the image.
  const fit = (value: number) => Math.min(1, Math.max(0, value));
  const cropW = fit(cropWidth / width);
  const cropH = fit(cropHeight / height);
  const pan = (value: number) => 1 - Math.max(-1, Math.min(1, value));
  return {
    x: Math.min(
      1 - cropW,
      fit((((width - cropWidth) / 2) * pan(panX)) / width),
    ),
    y: Math.min(
      1 - cropH,
      fit((((height - cropHeight) / 2) * pan(panY)) / height),
    ),
    width: cropW,
    height: cropH,
  };
}
