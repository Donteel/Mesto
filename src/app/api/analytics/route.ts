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
const bannerActions = {
  banner_shown: "shown",
  banner_clicked: "clicked",
  banner_closed: "closed",
} as const;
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
    const { error } = await (event.event === "post_shown" ||
    event.event === "post_opened"
      ? client.rpc("record_post_events", {
          post_codes: event.event === "post_shown" ? event.posts : [event.post],
          action: event.event === "post_shown" ? "feed_shown" : "opened",
        })
      : "banner" in event
        ? client.rpc("record_banner_event", {
            banner_code: event.banner,
            action: bannerActions[event.event],
          })
        : event.event === "catalog_shown"
          ? client.rpc("record_catalog_impressions", {
              target_slugs: event.profiles,
            })
          : event.event === "profile_viewed" && event.profile
            ? client.rpc("record_profile_view", {
                target_slug: event.profile,
                language: event.locale,
              })
            : (event.event === "whatsapp_clicked" ||
                  event.event === "phone_clicked") &&
                event.profile
              ? client.rpc("record_profile_contact", {
                  target_slug: event.profile,
                  action: event.event,
                  language: event.locale,
                })
              : event.event === "catalog_searched"
                ? client.rpc("record_catalog_search", {
                    language: event.locale,
                    query_used: event.has_query,
                    city_used: event.has_city,
                    category_used: event.has_category,
                    category: event.category,
                    city: event.city,
                  })
                : client.rpc("record_browser_event", {
                    action: event.event,
                    language: event.locale,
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
