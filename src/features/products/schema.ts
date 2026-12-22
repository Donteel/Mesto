import { z } from "zod";
import { slugPattern } from "@/features/profiles/slug";
export const MAX_PRODUCTS = 50;
export const priceSchema = z
  .string()
  .trim()
  .regex(/^\d{1,6}(?:[.,]\d{1,2})?$/)
  .transform((value) => {
    const [whole, fraction = ""] = value.replace(",", ".").split(".");
    return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  });
export const productSchema = z.object({
  revision: z.coerce.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
  id: z.uuid().optional(),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000),
  price: priceSchema,
});
export const removeProductSchema = z.object({
  revision: productSchema.shape.revision,
  id: z.uuid(),
});
export type ProductItem = {
  id: string;
  asset_id: string;
  name: string;
  description: string;
  price_agorot: number;
  position: number;
};
export const productImagePath = (id: string) => `/api/product-images/${id}`;
export const productAttachmentSchema = z.object({
  id: z.uuid(),
  asset_id: z.uuid(),
  name: z.string().min(1).max(120),
  description: z.string().max(2000).optional(),
  price_agorot: z.number().int().min(0).max(99999999),
  profile_slug: z.string().regex(slugPattern),
});
export type ProductAttachment = z.infer<typeof productAttachmentSchema>;
