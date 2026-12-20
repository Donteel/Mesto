"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireAdmin, requireStaff } from "./access";
import {
  createProfileSchema,
  moderationSchema,
  staffRoleSchema,
  type CreateProfileState,
  type ModerationState,
} from "./schema";
import {
  cleanupProfileAssets,
  imageStorageClient,
} from "@/features/uploads/storage.server";
import { cleanupWorkAssets } from "@/features/works/storage.server";

export async function moderateProfile(
  locale: Locale,
  _previous: ModerationState,
  form: FormData,
): Promise<ModerationState> {
  if (!isLocale(locale)) return { status: "error", error: "invalid" };
  // Every action verifies the current role independently of page access.
  const { client } = await requireStaff(locale, "profiles.moderate");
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

/** Create an empty working page for a registered account, then open its editor. */
export async function createProfileForAccount(
  locale: Locale,
  _previous: CreateProfileState,
  form: FormData,
): Promise<CreateProfileState> {
  if (!isLocale(locale)) return { status: "error", error: "invalid" };
  const { client } = await requireStaff(locale, "profiles.edit");
  const parsed = createProfileSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { status: "error", error: "invalid" };
  let profileId: string;
  try {
    const result = await client.rpc("admin_create_profile", {
      target_owner: parsed.data.ownerId,
    });
    if (result.error || !result.data)
      return {
        status: "error",
        error: result.error?.code === "P0002" ? "missing" : "unavailable",
      };
    profileId = result.data;
  } catch {
    return { status: "error", error: "unavailable" };
  }
  for (const language of ["ru", "he"])
    revalidatePath(`/${language}/admin/profiles`);
  redirect(`/${locale}/admin/profiles/${profileId}/edit`);
}

/**
 * Switches signing in off (or on again) for an account, for people who have
 * no page to block. Administrators cannot be banned from here.
 */
export async function setAccountBan(locale: Locale, form: FormData) {
  if (!isLocale(locale)) return false;
  const { user } = await requireAdmin(locale);
  const target = String(form.get("userId") ?? "");
  const ban = form.get("ban") === "1";
  if (!/^[0-9a-f-]{36}$/.test(target) || target === user.id) return false;
  const service = imageStorageClient();
  const role = await service
    .from("account_roles")
    .select("role")
    .eq("user_id", target)
    .maybeSingle();
  if (role.error || role.data) return false;
  const result = await service.auth.admin.updateUserById(target, {
    ban_duration: ban ? "876000h" : "none",
  });
  if (result.error) return false;
  for (const language of ["ru", "he"])
    revalidatePath(`/${language}/admin/profiles`);
  return true;
}

/** Grant, change or take away a staff role. Full administrators only. */
export async function setStaffRole(locale: Locale, form: FormData) {
  if (!isLocale(locale)) return false;
  const { client, user } = await requireAdmin(locale);
  const parsed = staffRoleSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success || parsed.data.userId === user.id) return false;
  const result = await client.rpc("admin_set_staff_role", {
    target_user: parsed.data.userId,
    new_role: parsed.data.role === "none" ? null : parsed.data.role,
  });
  if (result.error) return false;
  for (const language of ["ru", "he"])
    revalidatePath(`/${language}/admin/profiles`);
  return true;
}
