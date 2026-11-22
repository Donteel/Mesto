import { z } from "zod";
import { parseNewsDocument, newsDocumentText } from "./document";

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
export const newsSchema = z
  .object({
    titleRu: z.string().trim().max(180).default(""),
    bodyRu: z.string().trim().max(20000).default(""),
    titleHe: z.string().trim().max(180).default(""),
    bodyHe: z.string().trim().max(20000).default(""),
    intent: z.enum(["draft", "publish"]),
  })
  .superRefine((value, ctx) => {
    const fields = [value.titleRu, value.bodyRu, value.titleHe, value.bodyHe];
    if (value.intent === "publish" && fields.some((text) => !text))
      ctx.addIssue({ code: "custom", message: "translationsRequired" });
    else if (fields.every((text) => !text))
      ctx.addIssue({ code: "custom", message: "emptyDraft" });
  });
export const newsManagementSchema = z.object({
  revision: newsRevisionSchema.min(1),
  operation: z.enum(["unpublish", "delete"]),
});
export type NewsState = {
  error?: "translations" | "invalid" | "conflict" | "missing" | "unavailable";
};
const serializedDocument = z
  .string()
  .max(250000)
  .transform((value, ctx) => {
    try {
      return parseNewsDocument(value);
    } catch {
      ctx.addIssue({ code: "custom", message: "invalidDocument" });
      return z.NEVER;
    }
  });
export const newsDocumentFormSchema = z
  .object({
    titleRu: z.string().trim().max(180),
    titleHe: z.string().trim().max(180),
    documentRu: serializedDocument,
    documentHe: serializedDocument,
    intent: z.enum(["draft", "publish"]),
  })
  .superRefine((value, ctx) => {
    const fields = [
      value.titleRu,
      newsDocumentText(value.documentRu),
      value.titleHe,
      newsDocumentText(value.documentHe),
    ];
    if (value.intent === "publish" && fields.some((text) => !text))
      ctx.addIssue({ code: "custom", message: "translationsRequired" });
    else if (fields.every((text) => !text))
      ctx.addIssue({ code: "custom", message: "emptyDraft" });
  });
