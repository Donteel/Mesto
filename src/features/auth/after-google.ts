import "server-only";
import type { User } from "@supabase/supabase-js";
import type { Locale } from "@/i18n/config";
import type { createClient } from "@/lib/supabase/server";
import { CONSENT_VERSION } from "@/features/consent/version";
import { consentPath, hasCurrentConsent } from "@/features/consent/server";

type Client = Awaited<ReturnType<typeof createClient>>;

/**
 * Shared by the redirect callback and the popup sign-in: remember the
 * language for Google accounts, send profile owners to their dashboard, and
 * record the register-page consent (or send to the consent page without it).
 */
export async function afterGoogleSignIn(
  client: Client,
  user: User | null | undefined,
  destination: string,
  locale: Locale,
  signupChoice: { marketing: boolean } | null,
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
    if (profile.data) destination = `/${locale}/dashboard`;
  }
  if (!(await hasCurrentConsent(client, user.id))) {
    // Google sign-up from the register page carries the ticked boxes.
    const { error } = signupChoice
      ? await client.rpc("accept_terms", {
          version: CONSENT_VERSION,
          marketing: signupChoice.marketing,
          origin: "google",
          lang: locale,
        })
      : { error: true };
    if (error) destination = consentPath(locale, destination);
  }
  return destination;
}
