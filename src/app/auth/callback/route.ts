import { NextResponse, type NextRequest } from "next/server";
import { isLocale } from "@/i18n/config";
import { getServerEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { adoptProviderName } from "@/features/account/data";
import { authDestination } from "@/features/auth/redirect";
import { CONSENT_COOKIE, CONSENT_VERSION } from "@/features/consent/version";
import { consentPath, hasCurrentConsent } from "@/features/consent/server";
import { REFERRAL_COOKIE, referralCode } from "@/features/referrals/cookie";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const language = params.get("locale") ?? "ru";
  const locale = isLocale(language) ? language : "ru";
  const origin = getServerEnv().NEXT_PUBLIC_SITE_URL;
  const code = params.get("code");
  let destination = `/${locale}/login?notice=invalid-link`;
  let clearReferral = false;
  if (code && code.length <= 2048) {
    try {
      const client = await createClient();
      const { data, error } = await client.auth.exchangeCodeForSession(code);
      if (!error) {
        destination = authDestination(params.get("next"), locale);
        const user = data.user;
        // Google accounts are created without our locale; remember the
        // language the person signed up in for emails and alerts.
        if (user && !user.user_metadata?.locale) {
          try {
            await client.auth.updateUser({ data: { locale } });
          } catch {
            // The default language is an acceptable fallback.
          }
        }
        // Google gives a name: use it as the account name if none is set.
        if (user) {
          try {
            await adoptProviderName(client, user.id, user.user_metadata);
          } catch {
            // The chat asks for a name later if this did not work.
          }
        }
        // Google sign-up through an admin referral link: the database links
        // only a brand-new account, so returning users are never claimed.
        const referral = referralCode(
          request.cookies.get(REFERRAL_COOKIE)?.value,
        );
        if (user && referral) {
          try {
            const claimed = await client.rpc("claim_referral", {
              referral_code: referral,
            });
            if (claimed.data === true) clearReferral = true;
          } catch {
            // Never blocks sign-in.
          }
        }
        // Like a password login: profile owners land in their dashboard.
        if (user && destination === `/${locale}`) {
          const profile = await client
            .from("profiles")
            .select("id")
            .eq("owner_id", user.id)
            .maybeSingle();
          if (profile.data) destination = `/${locale}/dashboard`;
        }
        if (user && !(await hasCurrentConsent(client, user.id))) {
          // Google sign-up from the register page carries the ticked boxes.
          const choice = readSignupChoice(
            request.cookies.get(CONSENT_COOKIE)?.value,
          );
          const { error: consentError } = choice
            ? await client.rpc("accept_terms", {
                version: CONSENT_VERSION,
                marketing: choice.marketing,
                origin: "google",
                lang: locale,
              })
            : { error: true };
          if (consentError) destination = consentPath(locale, destination);
        }
      } else if (
        error.code === "pkce_code_verifier_not_found" ||
        error.code === "bad_code_verifier"
      ) {
        // Email confirmation happens at Auth before this session exchange.
        // A missing/mismatched browser verifier does not invalidate that step.
        const login = new URLSearchParams({ notice: "session-unavailable" });
        const next = authDestination(params.get("next"), locale);
        if (next !== `/${locale}` && next !== `/${locale}/reset-password`)
          login.set("next", next);
        destination = `/${locale}/login?${login}`;
      }
    } catch {
      // Tokens, codes and provider error details never appear in the response.
    }
  }
  const response = NextResponse.redirect(new URL(destination, origin));
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  if (clearReferral)
    response.cookies.set(REFERRAL_COOKIE, "", { path: "/", maxAge: 0 });
  if (request.cookies.has(CONSENT_COOKIE))
    response.cookies.set(CONSENT_COOKIE, "", {
      path: "/auth/callback",
      maxAge: 0,
    });
  return response;
}

function readSignupChoice(value: string | undefined) {
  if (!value || value.length > 200) return null;
  try {
    const parsed = JSON.parse(value) as { v?: unknown; m?: unknown };
    return parsed.v === CONSENT_VERSION
      ? { marketing: parsed.m === true }
      : null;
  } catch {
    return null;
  }
}
