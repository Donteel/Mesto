import { z } from "zod";
export const regionCodes = [
  "north",
  "haifa",
  "center",
  "tel-aviv",
  "jerusalem",
  "south",
  "judea-samaria",
] as const;
const code = z.string().regex(/^[a-z][a-z0-9-]{1,59}$/);
const unique = (values: string[]) => new Set(values).size === values.length;
export const serviceAreaSchema = z.object({
  serviceCountry: z.boolean().default(false),
  serviceCities: z.array(code).max(1300).refine(unique).default([]),
  serviceRegions: z
    .array(z.enum(regionCodes))
    .max(7)
    .refine(unique)
    .default([]),
});
export type ServiceArea = z.infer<typeof serviceAreaSchema>;
export type LocationOption = {
  code: string;
  label: string;
  search?: string;
  region?: string;
};
