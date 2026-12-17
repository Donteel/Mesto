"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { isLocale, type Locale } from "@/i18n/config";
import { getServerEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { authModes, authSchema, type AuthMode, type AuthState } from "./schema";
import { authDestination } from "./redirect";
import { googleClientId, googleSignInEnabled } from "./providers";
import { afterGoogleSignIn } from "./after-google";
import { cookies } from "next/headers";
import { CONSENT_COOKIE, CONSENT_VERSION } from "@/features/consent/version";
import { consentPath, hasCurrentConsent } from "@/features/consent/server";
import { REFERRAL_COOKIE, referralCode } from "@/features/referrals/cookie";

export async function submitAuth(
  mode: AuthMode,
  locale: Locale,
  _previous: AuthState,
  form: FormData,
): Promise<AuthState> {
  if (!authModes.includes(mode) || !isLocale(locale))
    return { status: "error", error: "invalid" };
  // This is an onboarding destination, never a role or a permission grant.
  const specialist = form.get("intent") === "specialist";
  const requested = form.get("next");
  const returnTo =
    typeof requested === "string" &&
    authDestination(requested, locale) !== `/${locale}`
      ? authDestination(requested, locale)
      : undefined;
  let loginDestination =
    returnTo ?? (specialist ? `/${locale}/dashboard/profile` : `/${locale}`);
  const parsed = authSchema(mode).safeParse({
    email: form.get("email") ?? undefined,
    password: form.get("password") ?? undefined,
    confirmPassword: form.get("confirmPassword") ?? undefined,
  });
  if (!parsed.success) {
    const fields: AuthState["fields"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (key === "email" || key === "password" || key === "confirmPassword")
        fields[key] = true;
    }
    return { status: "error", error: "invalid", fields };
  }
  if (mode === "register" && form.get("consent") !== "yes")
    return { status: "error", error: "consent" };
  try {
    const client = await createClient();
    const { email, password } = parsed.data;
    const callback = new URL(
      "/auth/callback",
      getServerEnv().NEXT_PUBLIC_SITE_URL,
    );
    callback.searchParams.set("locale", locale);
    callback.searchParams.set(
      "next",
      mode === "forgot"
        ? `/${locale}/reset-password`
        : (returnTo ??
            (specialist ? `/${locale}/dashboard/profile` : `/${locale}`)),
    );
    if (mode === "login") {
      const { data, error } = await client.auth.signInWithPassword({
        email: email!,
        password: password!,
      });
      if (error)
        return {
          status: "error",
          error: error.status === 429 ? "rateLimited" : "credentials",
        };
      if (!specialist && !returnTo && data.user) {
        const profile = await client
          .from("profiles")
          .select("id")
          .eq("owner_id", data.user.id)
          .maybeSingle();
        if (profile.error) return { status: "error", error: "unavailable" };
        if (profile.data) loginDestination = `/${locale}/dashboard`;
      }
      // Accounts made before the consent step (or a new policy version)
      // accept the terms once before continuing.
      if (data.user && !(await hasCurrentConsent(client, data.user.id)))
        loginDestination = consentPath(locale, loginDestination);
    } else if (mode === "register") {
      const referral = referralCode(
        (await cookies()).get(REFERRAL_COOKIE)?.value,
      );
      const { error } = await client.auth.signUp({
        email: email!,
        password: password!,
        options: {
          emailRedirectTo: callback.toString(),
          // Recorded by a database trigger with the database clock.
          data: {
            locale,
            consent_version: CONSENT_VERSION,
            marketing_opt_in: form.get("marketing") === "yes",
            // Admin-only referral link the visitor arrived through, if any.
            ...(referral ? { referral_code: referral } : {}),
          },
        },
      });
      if (error)
        return {
          status: "error",
          error: error.status === 429 ? "rateLimited" : "unavailable",
        };
      return { status: "emailSent" };
    } else if (mode === "forgot") {
      const { error } = await client.auth.resetPasswordForEmail(email!, {
        redirectTo: callback.toString(),
      });
      if (error)
        return {
          status: "error",
          error: error.status === 429 ? "rateLimited" : "unavailable",
        };
      return { status: "emailSent" };
    } else {
      const {
        data: { user },
        error: sessionError,
      } = await client.auth.getUser();
      if (sessionError || !user) return { status: "error", error: "expired" };
      const { error } = await client.auth.updateUser({ password: password! });
      if (error)
        return {
          status: "error",
          error: error.status === 429 ? "rateLimited" : "unavailable",
        };
      // A password reset ends the current session; sign in with the new password.
      const { error: signOutError } = await client.auth.signOut({
        scope: "local",
      });
      if (signOutError) return { status: "error", error: "unavailable" };
    }
  } catch {
    return { status: "error", error: "unavailable" };
  }
  revalidatePath(`/${locale}`, "layout");
  redirect(
    mode === "reset"
      ? `/${locale}/login?notice=password-updated`
      : loginDestination,
  );
}

/** Starts Google sign-in; new and existing accounts both come back signed in. */
export async function continueWithGoogle(locale: Locale, form: FormData) {
  if (!isLocale(locale) || !googleSignInEnabled())
    redirect(`/${isLocale(locale) ? locale : "ru"}/login`);
  const specialist = form.get("intent") === "specialist";
  const requested = form.get("next");
  const returnTo =
    typeof requested === "string" &&
    authDestination(requested, locale) !== `/${locale}`
      ? authDestination(requested, locale)
      : undefined;
  const callback = new URL(
    "/auth/callback",
    getServerEnv().NEXT_PUBLIC_SITE_URL,
  );
  callback.searchParams.set("locale", locale);
  callback.searchParams.set(
    "next",
    returnTo ?? (specialist ? `/${locale}/dashboard/profile` : `/${locale}`),
  );
  // The account does not exist yet; the callback records this choice.
  if (form.get("consent") === "yes") {
    (await cookies()).set(
      CONSENT_COOKIE,
      JSON.stringify({
        v: CONSENT_VERSION,
        m: form.get("marketing") === "yes",
      }),
      {
        httpOnly: true,
        sameSite: "lax",
        secure:
          new URL(getServerEnv().NEXT_PUBLIC_SITE_URL).protocol === "https:",
        path: "/auth/callback",
        maxAge: 60 * 30,
      },
    );
  }
  let url: string | undefined;
  try {
    const client = await createClient();
    // The PKCE verifier is stored in a cookie by the server client.
    const { data, error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: callback.toString(),
        queryParams: { prompt: "select_account" },
      },
    });
    if (!error) url = data.url;
  } catch {
    // Provider details never reach the page.
  }
  if (!url) redirect(`/${locale}/login?notice=provider-unavailable`);
  redirect(url);
}

/**
 * Finishes Google sign-in from Google's popup on our own domain: the ID token
 * is verified by Supabase Auth (audience = our client ID, hashed nonce).
 * Returns where to go next, or null when sign-in did not succeed.
 */
export async function signInWithGoogleToken(
  locale: Locale,
  input: {
    credential: string;
    nonce: string;
    specialist: boolean;
    next?: string;
    consent?: { marketing: boolean };
  },
): Promise<string | null> {
  if (!isLocale(locale) || !googleSignInEnabled() || !googleClientId())
    return null;
  const { credential, nonce } = input ?? {};
  if (
    typeof credential !== "string" ||
    typeof nonce !== "string" ||
    credential.length > 8192 ||
    nonce.length < 16 ||
    nonce.length > 128
  )
    return null;
  const returnTo =
    typeof input.next === "string" &&
    authDestination(input.next, locale) !== `/${locale}`
      ? authDestination(input.next, locale)
      : undefined;
  const destination =
    returnTo ??
    (input.specialist === true ? `/${locale}/dashboard/profile` : `/${locale}`);
  try {
    const client = await createClient();
    const cookieStore = await cookies();
    const { data, error } = await client.auth.signInWithIdToken({
      provider: "google",
      token: credential,
      nonce,
    });
    if (error) return null;
    const next = await afterGoogleSignIn(
      client,
      data.user,
      destination,
      locale,
      input.consent ? { marketing: input.consent.marketing === true } : null,
      referralCode(cookieStore.get(REFERRAL_COOKIE)?.value),
    );
    if (next.referralClaimed) cookieStore.delete(REFERRAL_COOKIE);
    revalidatePath(`/${locale}`, "layout");
    return next.destination;
  } catch {
    // Tokens and provider details never reach the page.
    return null;
  }
}

export async function signOut(locale: Locale) {
  if (!isLocale(locale)) throw new Error("Invalid language");
  const client = await createClient();
  const { error } = await client.auth.signOut({ scope: "local" });
  if (error) throw new Error("Unable to sign out");
  revalidatePath(`/${locale}`, "layout");
  redirect(`/${locale}/login`);
}
