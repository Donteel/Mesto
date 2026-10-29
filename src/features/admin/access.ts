import "server-only";
import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { requireUser } from "@/features/auth/session";
import type { createClient } from "@/lib/supabase/server";

export async function isAdmin(
  client: Awaited<ReturnType<typeof createClient>>,
  userId: string,
) {
  const result = await client
    .from("account_roles")
    .select("role")
    .eq("user_id", userId)
    .maybeSingle();
  if (result.error) throw new Error("Unable to verify administrator access");
  return result.data?.role === "admin";
}
export async function requireAdmin(locale: Locale) {
  const session = await requireUser(locale);
  if (!(await isAdmin(session.client, session.user.id))) notFound();
  return session;
}
