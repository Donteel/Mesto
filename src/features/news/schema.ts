import { z } from "zod";

export const NEWS_PAGE_SIZE = 10;
export const newsIdSchema = z.uuid();
export const newsRevisionSchema = z.number().int().min(0).max(2147483646);
export const newsPageSchema = z.preprocess(
  (value) =>
    value === undefined
      ? 1
      : typeof value === "string" && /^\d+$/.test(value)
        ? Number(value)
        : value,
  z.number().int().min(1).max(10000),
);
export const newsSchema = z.object({
  title: z.string().trim().min(1).max(180),
  body: z.string().trim().min(1).max(20000),
  intent: z.enum(["draft", "publish"]),
});
export const newsManagementSchema = z.object({
  revision: newsRevisionSchema.min(1),
  operation: z.enum(["unpublish", "delete"]),
});
export type NewsState = {
  error?: "invalid" | "conflict" | "missing" | "unavailable";
};
