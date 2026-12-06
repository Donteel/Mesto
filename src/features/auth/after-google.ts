import "server-only";
import type { User } from "@supabase/supabase-js";
import type { Locale } from "@/i18n/config";
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

/**
 * Shared by the redirect callback and the popup sign-in: remember the
 * language for Google accounts and send profile owners to their dashboard.
 */
export async function afterGoogleSignIn(
  client: Client,
  user: User | null | undefined,
  destination: string,
  locale: Locale,
) {
  if (!user) return destination;
  // Google accounts are created without our locale; remember the
  // language the person signed up in for emails and alerts.
  if (!user.user_metadata?.locale) {
    try {
      await client.auth.updateUser({ data: { locale } });
    } catch {
      // The default language is an acceptable fallback.
    }
  }
  // Like a password login: profile owners land in their dashboard.
  if (destination === `/${locale}`) {
    const profile = await client
      .from("profiles")
      .select("id")
      .eq("owner_id", user.id)
      .maybeSingle();
    if (profile.data) return `/${locale}/dashboard`;
  }
  return destination;
}
