import { describe, expect, it } from "vitest";
import {
  initialPhotoEdit,
  isEdited,
  outputSize,
  photoCrop,
  rotate,
  rotatedSize,
} from "@/features/works/photo-edit";

describe("works photo edit", () => {
  it("rotates in quarter turns both ways", () => {
    expect(rotate(0, 1)).toBe(90);
    expect(rotate(0, -1)).toBe(270);
    expect(rotate(270, 1)).toBe(0);
    expect(rotatedSize(4000, 3000, 90)).toEqual({ width: 3000, height: 4000 });
    expect(rotatedSize(4000, 3000, 180)).toEqual({ width: 4000, height: 3000 });
  });

  it("keeps the whole photo when nothing is chosen", () => {
    const crop = photoCrop(4000, 3000, initialPhotoEdit);
    expect(crop).toMatchObject({
      x: 0,
      y: 0,
      cropWidth: 4000,
      cropHeight: 3000,
    });
    expect(isEdited(initialPhotoEdit)).toBe(false);
  });

  it("crops a centred square from a rotated photo", () => {
    const edit = { ...initialPhotoEdit, rotation: 90 as const, shape: 1 };
    const crop = photoCrop(4000, 3000, edit);
    expect(crop.width).toBe(3000);
    expect(crop.height).toBe(4000);
    expect(crop.cropWidth).toBeCloseTo(3000);
    expect(crop.cropHeight).toBeCloseTo(3000);
    expect(crop.y).toBeCloseTo(500);
    expect(isEdited(edit)).toBe(true);
  });

  it("zoom and pan stay inside the photo", () => {
    const crop = photoCrop(4000, 3000, {
      rotation: 0,
      shape: null,
      view: { zoom: 2, panX: 1, panY: -1 },
    });
    expect(crop.cropWidth).toBeCloseTo(2000);
    expect(crop.x).toBeCloseTo(0);
    expect(crop.y + crop.cropHeight).toBeCloseTo(3000);
  });

  it("caps the longest side of the edited file", () => {
    expect(outputSize(8000, 6000)).toEqual({ width: 4096, height: 3072 });
    expect(outputSize(1200, 900)).toEqual({ width: 1200, height: 900 });
  });
});
