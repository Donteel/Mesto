import { z } from "zod";
import { serviceAreaSchema, type ServiceArea } from "../locations/schema";
import { workingHoursSchema, type WorkingHours } from "../hours/schema";
import type { ProfileValues } from "./recovery-schema";

const reservedSlugs = new Set([
  "admin",
  "api",
  "auth",
  "dashboard",
  "login",
  "register",
  "settings",
  "support",
  "mesto",
  "www",
]);

export function normalizePhone(value: string): string | null | undefined {
  if (!value.trim()) return null;
  let phone = value.replace(/[\s().-]/g, "");
  if (phone.startsWith("00")) phone = `+${phone.slice(2)}`;
  if (/^0\d{8,9}$/.test(phone)) phone = `+972${phone.slice(1)}`;
  if (/^972\d{8,9}$/.test(phone)) phone = `+${phone}`;
  return /^\+[1-9]\d{7,14}$/.test(phone) ? phone : undefined;
}

const contact = z
  .string()
  .max(40)
  .transform((value, context) => {
    const normalized = normalizePhone(value);
    if (normalized === undefined) {
      context.addIssue({ code: "custom", message: "Invalid phone number" });
      return z.NEVER;
    }
    return normalized;
  });

const reference = z
  .string()
  .max(60)
  .refine((value) => value === "" || /^[a-z0-9][a-z0-9-]{1,59}$/.test(value));

export const draftSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .min(3)
      .max(60)
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
      .refine((value) => !reservedSlugs.has(value)),
    displayName: z.string().trim().max(100),
    description: z.string().trim().max(3000),
    descriptionExtra: z.string().trim().max(3000).default(""),
    categoryCode: reference,
    extraCategories: z
      .preprocess(
        (value) =>
          typeof value === "string"
            ? value.split(",").filter(Boolean)
            : (value ?? []),
        z.array(reference.refine(Boolean)).max(2),
      )
      .default([]),
    byAppointment: z
      .preprocess((value) => value === true || value === "true", z.boolean())
      .default(false),
    phone: contact,
    whatsapp: contact,
    themeColor: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .transform((value) => value.toUpperCase()),
    revision: z.coerce.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    workingHours: workingHoursSchema.default(null),
  })
  .extend(serviceAreaSchema.shape);

export type ProfileField = keyof z.input<typeof draftSchema>;
export type DraftState = {
  status: "idle" | "saved" | "error";
  error?: "invalid" | "conflict" | "slugTaken" | "unavailable" | "outdated";
  fields?: Partial<Record<ProfileField, boolean>>;
  revision?: number;
  saved?: ProfileValues;
};

export type Draft = ServiceArea & {
  pendingSections?: string[];
  onboardingStep?: number;
  workingHours: WorkingHours;
  slug: string;
  displayName: string;
  description: string;
  descriptionExtra: string;
  categoryCode: string;
  extraCategories: string[];
  byAppointment: boolean;
  phone: string;
  whatsapp: string;
  themeColor: string;
  revision: number;
  avatarUrl: string | null;
  coverUrl: string | null;
  publishedSlug: string | null;
  publishedRevision: number | null;
  moderationBlocked: boolean;
};
export type ReferenceOption = {
  code: string;
  label: string;
  search?: string;
  region?: string;
};
