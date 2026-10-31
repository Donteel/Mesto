"use server";

import { cookies } from "next/headers";
import { publicClient } from "@/lib/supabase/public";
import { siteOrigin } from "@/lib/site";
import { VISITOR_CITY_COOKIE } from "./visitor";

export async function saveVisitorCity(code: string) {
  if (typeof code !== "string" || !/^[a-z][a-z0-9-]{0,59}$/.test(code))
    return false;
  try {
    const city = await publicClient()
      .from("cities")
      .select("code")
      .eq("code", code)
      .eq("active", true)
      .maybeSingle();
    if (city.error || !city.data) return false;
    (await cookies()).set(VISITOR_CITY_COOKIE, code, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      httpOnly: true,
      sameSite: "lax",
      secure: new URL(siteOrigin()).protocol === "https:",
    });
    return true;
  } catch {
    return false;
  }
}
