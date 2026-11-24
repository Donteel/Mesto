"use server";
import { revalidatePath } from "next/cache";
import { isLocale, type Locale } from "@/i18n/config";
import { requireAdmin } from "./access";
import { moderationSchema, type ModerationState } from "./schema";
import { cleanupProfileAssets } from "@/features/uploads/storage.server";
import { cleanupWorkAssets } from "@/features/works/storage.server";

export async function moderateProfile(
  locale: Locale,
  _previous: ModerationState,
  form: FormData,
): Promise<ModerationState> {
  if (!isLocale(locale)) return { status: "error", error: "invalid" };
  // Every action verifies the current role independently of page access.
  const { client } = await requireAdmin(locale);
  const parsed = moderationSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { status: "error", error: "invalid" };
  try {
    const profile = await client
      .from("profiles")
      .select("slug")
      .eq("id", parsed.data.profileId)
      .maybeSingle();
    if (profile.error) return { status: "error", error: "unavailable" };
    if (!profile.data) return { status: "error", error: "missing" };
    const result = await client.rpc(
      parsed.data.intent === "block"
        ? "admin_unpublish_profile"
        : "admin_allow_publication",
      { target_profile_id: parsed.data.profileId },
    );
    if (result.error)
      return {
        status: "error",
        error: result.error.code === "P0002" ? "missing" : "unavailable",
      };
    if (parsed.data.intent === "block")
      await cleanupProfileAssets(parsed.data.profileId);
    if (parsed.data.intent === "block")
      await cleanupWorkAssets(parsed.data.profileId);
    for (const language of ["ru", "he"]) {
      for (const route of [
        "",
        "/admin",
        "/admin/profiles",
        "/dashboard",
        "/dashboard/profile",
        `/p/${profile.data.slug}`,
      ])
        revalidatePath(`/${language}${route}`);
    }
    revalidatePath("/sitemap.xml");
    return { status: parsed.data.intent === "block" ? "blocked" : "allowed" };
  } catch {
    return { status: "error", error: "unavailable" };
  }
}
