import { NextResponse, type NextRequest } from "next/server";
import { isLocale } from "@/i18n/config";
import { getServerEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { authDestination } from "@/features/auth/redirect";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const language = params.get("locale") ?? "ru";
  const locale = isLocale(language) ? language : "ru";
  const origin = getServerEnv().NEXT_PUBLIC_SITE_URL;
  const code = params.get("code");
  let destination = `/${locale}/login?notice=invalid-link`;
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
        // Like a password login: profile owners land in their dashboard.
        if (user && destination === `/${locale}`) {
          const profile = await client
            .from("profiles")
            .select("id")
            .eq("owner_id", user.id)
            .maybeSingle();
          if (profile.data) destination = `/${locale}/dashboard`;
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
  return response;
}
