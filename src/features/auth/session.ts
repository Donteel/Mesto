import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { authDestination } from "./redirect";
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
  if (!user) {
    const path = (await headers()).get("x-mesto-path");
    const back =
      path &&
      path.startsWith(`/${locale}/admin`) &&
      authDestination(path, locale) === path
        ? `?next=${encodeURIComponent(path)}`
        : "";
    redirect(`/${locale}/login${back}`);
  }
  return { user, client };
}
