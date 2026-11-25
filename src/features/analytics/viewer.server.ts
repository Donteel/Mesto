import "server-only";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";

// True when the signed-in viewer owns this profile or is an admin (RLS decides).
// Anonymous visitors skip the database entirely.
export async function viewerManagesProfile(slug: string) {
  try {
    const store = await cookies();
    if (!store.getAll().some((cookie) => cookie.name.startsWith("sb-")))
      return false;
    const client = await createClient();
    const { data: claims } = await client.auth.getClaims();
    if (!claims?.claims?.sub) return false;
    const { data } = await client
      .from("profiles")
      .select("id")
      .eq("slug", slug)
      .maybeSingle();
    return Boolean(data);
  } catch {
    return false;
  }
}
