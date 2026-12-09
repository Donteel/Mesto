import "server-only";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { Locale } from "@/i18n/config";
import { CONSENT_VERSION } from "./version";

type Client = SupabaseClient<Database>;

/** True when the account accepted the current terms + privacy policy. */
export async function hasCurrentConsent(client: Client, userId: string) {
  const { data, error } = await client
    .from("user_consents")
    .select("policy_version")
    .eq("user_id", userId)
    .eq("kind", "terms")
    .eq("policy_version", CONSENT_VERSION)
    .limit(1);
  // An outage must not lock people out; the next visit asks again.
  if (error) return true;
  return data.length > 0;
}

export function consentPath(locale: Locale, next: string) {
  return `/${locale}/consent?${new URLSearchParams({ next })}`;
}

/** Sends a signed-in account without current consent to the consent page. */
export async function requireConsent(
  client: Client,
  userId: string,
  locale: Locale,
  next: string,
) {
  if (!(await hasCurrentConsent(client, userId)))
    redirect(consentPath(locale, next));
}

/** Latest newsletter choice; no row means the person never opted in. */
export async function readMarketingConsent(client: Client, userId: string) {
  const { data } = await client
    .from("user_consents")
    .select("granted")
    .eq("user_id", userId)
    .eq("kind", "marketing")
    .order("id", { ascending: false })
    .limit(1);
  return Boolean(data?.[0]?.granted);
}
