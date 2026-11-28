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
