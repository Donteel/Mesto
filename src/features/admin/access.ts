import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { requireUser } from "@/features/auth/session";
import type { createClient } from "@/lib/supabase/server";
import {
  isStaffRole,
  staffCan,
  type StaffPermission,
  type StaffRole,
} from "./roles";

type Client = Awaited<ReturnType<typeof createClient>>;

/** The signed-in account's own staff role, or null for everyone else. */
export async function readStaffRole(
  client: Client,
  userId: string,
): Promise<StaffRole | null> {
  const result = await client
    .from("account_roles")
    .select("role")
    .eq("user_id", userId)
    .maybeSingle();
  if (result.error) throw new Error("Unable to verify administrator access");
  return isStaffRole(result.data?.role) ? result.data.role : null;
}

/** Full administrator only. */
export async function isAdmin(client: Client, userId: string) {
  return (await readStaffRole(client, userId)) === "admin";
}

export async function hasStaffPermission(
  client: Client,
  userId: string,
  permission: StaffPermission,
) {
  return staffCan(await readStaffRole(client, userId), permission);
}

// One role read per request, however many layouts and pages ask.
const requestStaff = cache(async (locale: Locale) => {
  const session = await requireUser(locale);
  const role = await readStaffRole(session.client, session.user.id);
  return { ...session, role };
});

/**
 * Any staff member (no permission given) or one with the permission.
 * Everyone else gets a 404, as before.
 */
export async function requireStaff(
  locale: Locale,
  permission?: StaffPermission,
) {
  const session = await requestStaff(locale);
  const { role } = session;
  if (!role || (permission && !staffCan(role, permission))) notFound();
  return { ...session, role };
}

/** Full administrator only. */
export async function requireAdmin(locale: Locale) {
  return requireStaff(locale, "roles");
}
