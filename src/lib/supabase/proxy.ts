import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getServerEnv } from "@/lib/env";
import type { Database } from "@/types/database";

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const noCache = () =>
    response.headers.set("Cache-Control", "private, no-store");
  noCache();
  // Public shell remains available before Supabase is configured.
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  )
    return response;
  const env = getServerEnv();
  const supabase = createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookieOptions: {
        sameSite: "lax",
        secure: new URL(env.NEXT_PUBLIC_SITE_URL).protocol === "https:",
      },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(values) {
          for (const { name, value } of values)
            request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of values)
            response.cookies.set(name, value, options);
          noCache();
        },
      },
    },
  );
  try {
    const home = request.nextUrl.pathname.match(/^\/(ru|he)\/?$/);
    const browsingCatalog =
      request.nextUrl.searchParams.get("view") === "catalog" ||
      ["q", "city", "category", "page"].some((key) =>
        request.nextUrl.searchParams.has(key),
      );
    if (home && !browsingCatalog) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const { data: profile, error } = await supabase
          .from("profiles")
          .select("id")
          .eq("owner_id", user.id)
          .maybeSingle();
        if (!error && profile) {
          const target = request.nextUrl.clone();
          target.pathname = `/${home[1]}/dashboard`;
          target.search = "";
          const destination = NextResponse.redirect(target);
          for (const cookie of response.cookies.getAll())
            destination.cookies.set(cookie);
          destination.headers.set("Cache-Control", "private, no-store");
          return destination;
        }
      }
    } else await supabase.auth.getClaims();
  } catch {
    // Protected pages/actions independently verify the user and handle outages.
  }
  return response;
}
