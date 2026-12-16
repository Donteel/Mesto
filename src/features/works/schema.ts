import { z } from "zod";
export const MAX_WORKS = 12;
export const MAX_VIDEOS = 3;
export const MAX_VIDEO_BYTES = 25 * 1024 * 1024;
export const MAX_VIDEO_SECONDS = 60;
export const workUploadSchema = z.object({
  revision: z.coerce.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
});
export const workChangeSchema = workUploadSchema.extend({
  assetId: z.uuid(),
  intent: z.enum(["caption", "remove"]),
  caption: z.string().trim().max(200).default(""),
});
export const workOrderSchema = workUploadSchema.extend({
  intent: z.literal("reorder"),
  order: z
    .string()
    .max(12 * 37)
    .transform((value) => value.split(","))
    .pipe(z.array(z.uuid()).min(1).max(MAX_WORKS)),
});
export type WorkItem = {
  assetId: string;
  caption: string;
  kind: "image" | "video";
  width: number;
  height: number;
  duration: number | null;
};
export const workMediaPath = (id: string, poster = false) =>
  `/api/work-media/${id}${poster ? "?poster=1" : ""}`;
