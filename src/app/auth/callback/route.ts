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
      const { error } = await client.auth.exchangeCodeForSession(code);
      if (!error) destination = authDestination(params.get("next"), locale);
    } catch {
      // Tokens, codes and provider error details never appear in the response.
    }
  }
  const response = NextResponse.redirect(new URL(destination, origin));
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
