import "server-only";
import type { User } from "@supabase/supabase-js";
import { isLocale, type Locale } from "@/i18n/config";
import type { createClient } from "@/lib/supabase/server";
import { CONSENT_VERSION } from "@/features/consent/version";
import { consentPath, hasCurrentConsent } from "@/features/consent/server";
import { adoptProviderName } from "@/features/account/data";

type Client = Awaited<ReturnType<typeof createClient>>;

/**
 * Shared by the redirect callback and the popup sign-in: remember the
 * language for Google accounts, send profile owners to their dashboard, and
 * record the register-page consent (or send to the consent page without it).
 * Also adopts the Google name and claims an admin referral code; returns
 * whether the referral was claimed so the caller can clear its cookie.
 */
export async function afterGoogleSignIn(
  client: Client,
  user: User | null | undefined,
  destination: string,
  locale: Locale,
  signupChoice: { marketing: boolean } | null,
  referral: string | null = null,
): Promise<{ destination: string; referralClaimed: boolean }> {
  let referralClaimed = false;
  if (!user) return { destination, referralClaimed };
  // Google accounts come without our language, and Google's own profile
  // can bring a "locale" like "en" or "iw" (read as Russian by the
  // database). Remember the language of the page they signed in from
  // unless the account already holds one of ours.
  if (!isLocale(String(user.user_metadata?.locale ?? ""))) {
    try {
      await client.auth.updateUser({ data: { locale } });
    } catch {
      // The default language is an acceptable fallback.
    }
  }
  // Google gives a name: use it as the account name if none is set.
  try {
    await adoptProviderName(client, user.id, user.user_metadata);
  } catch {
    // The chat asks for a name later if this did not work.
  }
  // Google sign-up through an admin referral link: the database links
  // only a brand-new account, so returning users are never claimed.
  if (referral) {
    try {
      const claimed = await client.rpc("claim_referral", {
        referral_code: referral,
      });
      if (claimed.data === true) referralClaimed = true;
    } catch {
      // Never blocks sign-in.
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
  return { destination, referralClaimed };
}
