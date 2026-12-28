"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isLocale, type Locale } from "@/i18n/config";
import { requireAdmin, requireStaff } from "@/features/admin/access";

const decisionSchema = z.discriminatedUnion("decision", [
  z.object({
    decision: z.literal("hide"),
    id: z.uuid(),
    reason: z.string().trim().min(3).max(300),
  }),
  z.object({
    decision: z.enum(["restore", "delete", "dismiss"]),
    id: z.uuid(),
  }),
]);

function refresh() {
  for (const language of ["ru", "he"])
    revalidatePath(`/${language}/admin/reviews`);
}

/** Hides, restores or deletes a review, or puts its complaints aside. */
export async function moderateReview(locale: Locale, form: FormData) {
  if (!isLocale(locale)) return false;
  const parsed = decisionSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return false;
  const { client } = await requireStaff(locale, "reviews.moderate");
  const result = await client.rpc("admin_moderate_review", {
    target_review: parsed.data.id,
    decision: parsed.data.decision,
    reason: "reason" in parsed.data ? parsed.data.reason : undefined,
  });
  refresh();
  return !result.error;
}

/** The switch for the whole feature; nothing is deleted either way. */
export async function setReviewsEnabled(locale: Locale, form: FormData) {
  if (!isLocale(locale)) return false;
  const { client } = await requireAdmin(locale);
  const result = await client.rpc("admin_set_reviews_enabled", {
    turn_on: form.get("on") === "true",
  });
  refresh();
  return !result.error;
}
