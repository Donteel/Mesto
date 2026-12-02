import { z } from "zod";
import { catalogSchema } from "../catalog/schema";

export const ADMIN_PAGE_SIZE = 20;
export const adminFilters = catalogSchema.pick({ q: true, page: true }).extend({
  status: z.enum(["published", "blocked", "all"]).default("published"),
});
export const moderationSchema = z.object({
  profileId: z.uuid(),
  intent: z.enum(["block", "allow"]),
});
export type ModerationState = {
  status: "idle" | "blocked" | "allowed" | "error";
  error?: "invalid" | "missing" | "unavailable";
};
export const accountFilters = catalogSchema
  .pick({ q: true, page: true })
  .extend({
    status: z.enum(["without_profile", "all"]).default("without_profile"),
  });
export const createProfileSchema = z.object({ ownerId: z.uuid() });
export type CreateProfileState = {
  status: "idle" | "error";
  error?: "invalid" | "missing" | "unavailable";
};
