import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getServerEnv } from "@/lib/env";
import type { Database, Json } from "@/types/database";
import {
  processProfileReminders,
  reminderConfig,
  renderProfileReminder,
  sendProfileReminder,
} from "./email";

export async function runProfileReminders() {
  const config = reminderConfig(process.env);
  if (!config) return { configured: false, sent: 0, failed: 0, skipped: 0 };
  const env = getServerEnv();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret?.startsWith("sb_secret_"))
    throw new Error("Profile reminder database is not configured");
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
  const result = await processProfileReminders({
    claim: async () => {
      const { data, error } = await client.rpc("claim_profile_reminder", {
        min_age_days: config.minAgeDays,
        daily_limit: config.dailyLimit,
      });
      if (error) throw new Error("Profile reminder claim unavailable");
      return data?.[0] ?? null;
    },
    prepare: async (job) => {
      const { data, error } = await client.rpc("prepare_profile_reminder", {
        job_id: job.job_id,
        claim_token: job.claim_token,
        frozen_payload: (job.provider_payload ??
          renderProfileReminder(job, config)) as Json,
      });
      if (error) throw new Error("Profile reminder preparation unavailable");
      return data;
    },
    send: (job) => sendProfileReminder(job, config),
    finish: async (job, delivered) => {
      const { error } = await client.rpc("finish_profile_reminder", {
        job_id: job.job_id,
        claim_token: job.claim_token,
        delivered,
      });
      if (error)
        throw new Error("Profile reminder acknowledgement unavailable");
    },
  });
  return { configured: true, ...result };
}
