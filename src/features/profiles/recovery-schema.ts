import { z } from "zod";
import { serviceAreaSchema } from "../locations/schema";

// Preserve incomplete or invalid input as well, so validation cannot erase it.
export const profileRecoverySchema = z.object({
  fields: z.object({
    slug: z.string().max(60),
    displayName: z.string().max(100),
    description: z.string().max(3000),
    descriptionExtra: z.string().max(3000).default(""),
    categoryCode: z.string().max(60),
    // Comma-separated codes and "true"/"" keep every field a string.
    extraCategories: z.string().max(200).default(""),
    byAppointment: z.string().max(5).default(""),
    phone: z.string().max(40),
    whatsapp: z.string().max(40),
    themeColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  }),
  hours: z
    .array(
      z
        .object({ open: z.string().max(5), close: z.string().max(5) })
        .nullable(),
    )
    .length(7)
    .nullable(),
  area: serviceAreaSchema,
});

export type ProfileValues = z.infer<typeof profileRecoverySchema>;
