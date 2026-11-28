import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getServerEnv } from "@/lib/env";
import type { Database } from "@/types/database";
import type { Locale } from "@/i18n/config";

export async function createClient(
  locale?: Locale,
  extraHeaders?: Record<string, string>,
) {
  const env = getServerEnv();
  const cookieStore = await cookies();
  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      global:
        locale || extraHeaders
          ? {
              headers: {
                ...(locale ? { "x-mesto-locale": locale } : {}),
                ...extraHeaders,
              },
            }
          : undefined,
      cookieOptions: {
        sameSite: "lax",
        secure: new URL(env.NEXT_PUBLIC_SITE_URL).protocol === "https:",
      },
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll(values) {
          try {
            for (const { name, value, options } of values)
              cookieStore.set(name, value, options);
          } catch {
            // Server Components cannot write cookies; proxy refreshes them first.
          }
        },
      },
    },
  );
}
