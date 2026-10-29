"use client";

import { createBrowserClient } from "@supabase/ssr";
import { parsePublicEnv } from "@/lib/env-schema";
import type { Database } from "@/types/database";

export function createClient() {
  const env = parsePublicEnv({
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
  return createBrowserClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookieOptions: {
        sameSite: "lax",
        secure: new URL(env.NEXT_PUBLIC_SITE_URL).protocol === "https:",
      },
    },
  );
}
