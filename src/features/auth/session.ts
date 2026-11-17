import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Locale } from "@/i18n/config";

export async function requireUser(locale: Locale) {
  const client = await createClient(locale);
  const {
    data: { user },
    error,
  } = await client.auth.getUser();
  if (error && (!error.status || error.status >= 500))
    throw new Error("Authentication service unavailable");
  if (!user) redirect(`/${locale}/login`);
  return { user, client };
}
