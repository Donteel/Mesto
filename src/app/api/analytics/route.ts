import { createHash, randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { getServerEnv } from "@/lib/env";
import { siteOrigin } from "@/lib/site";
import type { Database } from "@/types/database";
import {
  createAnalyticsLimiter,
  readAnalyticsRequest,
} from "@/features/analytics/request";

export const runtime = "nodejs";
const allow = createAnalyticsLimiter();
const salt = randomBytes(32);
const response = (status: number) =>
  new Response(null, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  const ip = (request.headers.get("x-forwarded-for") ?? "unknown")
    .split(",")[0]
    .trim();
  const key = createHash("sha256").update(salt).update(ip).digest("hex");
  if (!allow(key)) return response(429);
  const event = await readAnalyticsRequest(request, siteOrigin());
  if (!event) return response(400);
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret?.startsWith("sb_secret_")) return response(503);
  try {
    const client = createClient<Database>(
      getServerEnv().NEXT_PUBLIC_SUPABASE_URL,
      secret,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      },
    );
    const flags = event.event === "catalog_searched" ? event : null;
    const { error } = await (event.event === "profile_viewed" && event.profile
      ? client.rpc("record_profile_view", {
          target_slug: event.profile,
          language: event.locale,
        })
      : client.rpc("record_browser_event", {
          action: event.event,
          language: event.locale,
          query_used: flags?.has_query ?? false,
          city_used: flags?.has_city ?? false,
          category_used: flags?.has_category ?? false,
        }));
    if (error) {
      console.warn("Analytics counter unavailable");
      return response(503);
    }
    return response(204);
  } catch {
    console.warn("Analytics counter unavailable");
    return response(503);
  }
}
