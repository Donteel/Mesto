import { createHash, randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { isPreviewBot, localeCookie, shareLinkLocale } from "@/i18n/preference";
import { getServerEnv } from "@/lib/env";
import { siteOrigin } from "@/lib/site";
import type { Database } from "@/types/database";
import { createAnalyticsLimiter } from "@/features/analytics/request";
import {
  REFERRAL_COOKIE,
  REFERRAL_MAX_AGE,
  REFERRAL_VISITOR_COOKIE,
  referralCode,
  referralVisitor,
} from "@/features/referrals/cookie";

export const runtime = "nodejs";
const allow = createAnalyticsLimiter();
const salt = randomBytes(32);

/**
 * Admin referral link: remembers the link (first link
 * wins), counts the visit once per browser and opens the specialist page.
 * The visitor sees an ordinary redirect; nothing about the link reaches the page.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code: raw } = await params;
  const code = referralCode(raw);
  const locale = shareLinkLocale({
    asked: request.nextUrl.searchParams.get("l"),
    saved: request.cookies.get(localeCookie)?.value,
    acceptLanguage: request.headers.get("accept-language"),
    userAgent: request.headers.get("user-agent"),
  });
  const response = NextResponse.redirect(
    new URL(`/${locale}/masters`, siteOrigin()),
    307,
  );
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Robots-Tag", "noindex");
  // A preview fetcher is not a visitor: no count, no cookies.
  if (!code || isPreviewBot(request.headers.get("user-agent"))) return response;
  const secure = new URL(siteOrigin()).protocol === "https:";
  const options = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure,
    path: "/",
    maxAge: REFERRAL_MAX_AGE,
  };
  const visitor =
    referralVisitor(request.cookies.get(REFERRAL_VISITOR_COOKIE)?.value) ??
    randomBytes(18).toString("base64url");
  response.cookies.set(REFERRAL_VISITOR_COOKIE, visitor, options);
  let known = false;
  const ip = (request.headers.get("x-forwarded-for") ?? "unknown")
    .split(",")[0]
    .trim();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (
    allow(createHash("sha256").update(salt).update(ip).digest("hex")) &&
    secret?.startsWith("sb_secret_")
  ) {
    try {
      const client = createClient<Database>(
        getServerEnv().NEXT_PUBLIC_SUPABASE_URL,
        secret,
        {
          auth: {
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false,
          },
        },
      );
      const { data } = await client.rpc("record_referral_click", {
        referral_code: code,
        visitor_id: visitor,
      });
      known = data === true;
    } catch {
      // The visitor still reaches the page; only the count is missed.
    }
  }
  // First link wins: a later manager's link does not replace an earlier one.
  // Unknown codes are not stored (when the count could not be checked, the
  // code is kept and checked again at sign-up).
  const unchecked = !secret?.startsWith("sb_secret_");
  if (
    (known || unchecked) &&
    !referralCode(request.cookies.get(REFERRAL_COOKIE)?.value)
  )
    response.cookies.set(REFERRAL_COOKIE, code, options);
  return response;
}
