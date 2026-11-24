import { z } from "zod";

export const categorySchema = z.object({
  code: z.string().regex(/^[a-z0-9][a-z0-9-]{1,59}$/),
  nameRu: z.string().trim().min(1).max(120),
  nameHe: z.string().trim().min(1).max(120),
  active: z.enum(["true", "false"]).transform((value) => value === "true"),
  revision: z.coerce.number().int().min(0).max(2147483646),
});

export type CategoryState = {
  error?: "invalid" | "duplicate" | "conflict" | "missing" | "unavailable";
};

export const categoryFilters = z.object({
  q: z.string().trim().max(120).default(""),
  status: z.enum(["all", "active", "inactive"]).default("all"),
  page: z.coerce.number().int().min(1).max(10000).default(1),
});
