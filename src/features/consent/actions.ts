"use server";

import { redirect, unstable_rethrow } from "next/navigation";
import { revalidatePath } from "next/cache";
import { isLocale, type Locale } from "@/i18n/config";
import { createClient } from "@/lib/supabase/server";
import { authDestination } from "@/features/auth/redirect";
import { CONSENT_VERSION } from "./version";

export type ConsentState = { error?: "consent" | "unavailable" };

export async function acceptConsent(
  locale: Locale,
  _previous: ConsentState,
  form: FormData,
): Promise<ConsentState> {
  if (!isLocale(locale)) return { error: "unavailable" };
  if (form.get("consent") !== "yes") return { error: "consent" };
  const next = form.get("next");
  const destination = authDestination(
    typeof next === "string" ? next : null,
    locale,
  );
  try {
    const client = await createClient(locale);
    const {
      data: { user },
    } = await client.auth.getUser();
    if (!user) redirect(`/${locale}/login`);
    const { error } = await client.rpc("accept_terms", {
      version: CONSENT_VERSION,
      // Unticked here means "no", which also covers a later unsubscribe.
      marketing: form.get("marketing") === "yes",
      origin: "consent_page",
      lang: locale,
    });
    if (error) return { error: "unavailable" };
  } catch (error) {
    unstable_rethrow(error);
    return { error: "unavailable" };
  }
  revalidatePath(`/${locale}`, "layout");
  redirect(destination);
}

export type NewsletterState = {
  status: "idle" | "saved" | "error";
  subscribed?: boolean;
};

export async function saveNewsletter(
  locale: Locale,
  _previous: NewsletterState,
  form: FormData,
): Promise<NewsletterState> {
  if (!isLocale(locale)) return { status: "error" };
  const subscribed = form.get("marketing") === "yes";
  try {
    const client = await createClient(locale);
    const { error } = await client.rpc("set_marketing_consent", {
      granted: subscribed,
      version: CONSENT_VERSION,
      lang: locale,
    });
    if (error) return { status: "error" };
  } catch {
    return { status: "error" };
  }
  return { status: "saved", subscribed };
}
