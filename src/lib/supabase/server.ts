import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getServerEnv } from "@/lib/env";
import type { Database } from "@/types/database";

export async function createClient() {
  const env = getServerEnv();
  const cookieStore = await cookies();
  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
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
