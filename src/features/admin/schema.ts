import { z } from "zod";
import { catalogSchema } from "../catalog/schema";

export const ADMIN_PAGE_SIZE = 20;
export const userStatuses = [
  "all",
  "without_profile",
  "draft",
  "published",
  "blocked",
  "staff",
] as const;
export type UserStatus = (typeof userStatuses)[number];
/** Filters of the merged accounts + pages list. */
export const adminFilters = catalogSchema.pick({ q: true, page: true }).extend({
  status: z.enum(userStatuses).default("all"),
});
export const moderationSchema = z.object({
  profileId: z.uuid(),
  intent: z.enum(["block", "allow"]),
});
export type ModerationState = {
  status: "idle" | "blocked" | "allowed" | "error";
  error?: "invalid" | "missing" | "unavailable";
};
export const createProfileSchema = z.object({ ownerId: z.uuid() });
export type CreateProfileState = {
  status: "idle" | "error";
  error?: "invalid" | "missing" | "unavailable";
};
export const staffRoleSchema = z.object({
  userId: z.uuid(),
  role: z.enum(["none", "moderator", "editor", "admin"]),
});
