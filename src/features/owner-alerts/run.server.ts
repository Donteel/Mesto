import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getServerEnv } from "@/lib/env";
import type { Database } from "@/types/database";
import {
  renderAlert,
  renderDigest,
  sendTelegram,
  telegramConfig,
  type OwnerAlert,
  type OwnerDigest,
} from "./telegram";

export async function runOwnerAlerts() {
  const config = telegramConfig(process.env);
  if (!config) return { configured: false, sent: 0, failed: 0, digest: false };
  const env = getServerEnv();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret?.startsWith("sb_secret_"))
    throw new Error("Owner alerts database is not configured");
  const client = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, secret, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      fetch: (url, init) =>
        fetch(url, { ...init, signal: AbortSignal.timeout(10_000) }),
    },
  });
  const origin = env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  let sent = 0;
  let failed = 0;
  const claimed = await client.rpc("claim_owner_alerts");
  if (claimed.error) throw new Error("Owner alert claim unavailable");
  for (const alert of (claimed.data ?? []) as OwnerAlert[]) {
    try {
      await sendTelegram(config, renderAlert(alert, origin));
    } catch {
      // Lease expiry retries it later.
      failed++;
      continue;
    }
    sent++;
    const done = await client.rpc("finish_owner_alert", { alert_id: alert.id });
    if (done.error) throw new Error("Owner alert acknowledgement unavailable");
  }
  let digest = false;
  const day = await client.rpc("claim_owner_digest");
  if (day.error) throw new Error("Owner digest claim unavailable");
  if (day.data) {
    let delivered = false;
    try {
      const data = await client.rpc("owner_digest", { digest_day: day.data });
      if (data.error) throw new Error("Owner digest unavailable");
      await sendTelegram(
        config,
        renderDigest(data.data as unknown as OwnerDigest, origin),
      );
      delivered = true;
    } catch {
      failed++;
    }
    await client.rpc("finish_owner_digest", {
      digest_day: day.data,
      delivered,
    });
    digest = delivered;
  }
  return { configured: true, sent, failed, digest };
}
