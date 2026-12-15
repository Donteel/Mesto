import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { authenticated } from "./authenticated";

/**
 * Who is looking at a public page: a guest, a signed-in account without a
 * specialist page yet, or a specialist who already has one. Pages use it to
 * stop offering "create your page" to people who already made it.
 */
export type Viewer = "guest" | "member" | "specialist";

export const viewerKind = cache(async (): Promise<Viewer> => {
  if (!(await authenticated())) return "guest";
  try {
    const client = await createClient();
    const {
      data: { user },
    } = await client.auth.getUser();
    if (!user || user.is_anonymous) return "guest";
    const { data } = await client
      .from("profiles")
      .select("id")
      .eq("owner_id", user.id)
      .limit(1)
      .maybeSingle();
    return data ? "specialist" : "member";
  } catch {
    return "member";
  }
});
