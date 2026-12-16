import { avatarCrop, type AvatarView } from "@/features/profiles/avatar-crop";

export type Rotation = 0 | 90 | 180 | 270;
/** Width / height of the frame; null keeps the photo's own shape. */
export type FrameShape = number | null;
export type PhotoEdit = {
  rotation: Rotation;
  shape: FrameShape;
  view: AvatarView;
};

export const initialPhotoEdit: PhotoEdit = {
  rotation: 0,
  shape: null,
  view: { zoom: 1, panX: 0, panY: 0 },
};
/** Longest side of an edited photo. The server shrinks it further. */
export const EDITED_MAX_SIDE = 4096;

export function rotate(rotation: Rotation, turn: 1 | -1): Rotation {
  return ((((rotation + turn * 90) % 360) + 360) % 360) as Rotation;
}

export function rotatedSize(width: number, height: number, rotation: Rotation) {
  return rotation % 180 ? { width: height, height: width } : { width, height };
}

export function isEdited(edit: PhotoEdit) {
  return edit.rotation !== 0 || edit.shape !== null || edit.view.zoom !== 1;
}

/** Crop rectangle in pixels of the rotated photo. */
export function photoCrop(width: number, height: number, edit: PhotoEdit) {
  const size = rotatedSize(width, height, edit.rotation);
  const aspect = edit.shape ?? size.width / size.height;
  const crop = avatarCrop(
    size.width,
    size.height,
    edit.view.zoom,
    edit.view.panX,
    edit.view.panY,
    aspect,
  );
  return {
    ...size,
    aspect,
    x: crop.x * size.width,
    y: crop.y * size.height,
    cropWidth: crop.width * size.width,
    cropHeight: crop.height * size.height,
  };
}

export function outputSize(cropWidth: number, cropHeight: number) {
  const scale = Math.min(1, EDITED_MAX_SIDE / Math.max(cropWidth, cropHeight));
  return {
    width: Math.max(1, Math.round(cropWidth * scale)),
    height: Math.max(1, Math.round(cropHeight * scale)),
  };
}

/** Draws the rotated and cropped photo so that it fills the canvas. */
export function drawPhoto(
  context: CanvasRenderingContext2D,
  image: CanvasImageSource,
  width: number,
  height: number,
  edit: PhotoEdit,
) {
  const crop = photoCrop(width, height, edit);
  const canvas = context.canvas;
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = "high";
  context.scale(canvas.width / crop.cropWidth, canvas.height / crop.cropHeight);
  context.translate(-crop.x, -crop.y);
  context.translate(crop.width / 2, crop.height / 2);
  context.rotate((edit.rotation * Math.PI) / 180);
  context.drawImage(image, -width / 2, -height / 2, width, height);
  context.restore();
}
