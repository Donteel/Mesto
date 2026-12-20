import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { localeCookie, preferredLocale } from "@/i18n/preference";

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  // Language-free share links: /p/<slug> and /masters go to the visitor's language.
  if (path.startsWith("/p/") || path === "/masters") {
    const locale = preferredLocale(
      request.cookies.get(localeCookie)?.value,
      request.headers.get("accept-language"),
    );
    const target = request.nextUrl.clone();
    target.pathname = `/${locale}${request.nextUrl.pathname}`;
    const response = NextResponse.redirect(target, 307);
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("Vary", "Accept-Language, Cookie");
    return response;
  }
  // Permanent, so search engines merge "/" into the Russian home page instead
  // of keeping it as a separate result.
  if (request.nextUrl.pathname === "/")
    return NextResponse.redirect(
      new URL(`/ru${request.nextUrl.search}`, request.url),
      308,
    );
  // Lets 404 pages (which get no route params) answer in the page's language.
  const locale = path.match(/^\/(ru|he)(?:\/|$)/)?.[1];
  if (locale) request.headers.set("x-mesto-locale", locale);
  // Lets a sign-in redirect come back to the page that asked for it.
  request.headers.set("x-mesto-path", path);
  return updateSession(request);
}

export const config = {
  matcher: ["/", "/p/:path*", "/masters", "/ru/:path*", "/he/:path*"],
};
