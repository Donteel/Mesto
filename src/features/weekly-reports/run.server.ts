import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getServerEnv } from "@/lib/env";
import type { Database, Json } from "@/types/database";
import {
  processWeeklyReports,
  renderWeeklyReport,
  sendWeeklyReport,
  weeklyReportConfig,
} from "./email";

export async function runWeeklyReports() {
  const config = weeklyReportConfig(process.env);
  if (!config)
    return { configured: false, queued: 0, sent: 0, failed: 0, skipped: 0 };
  const env = getServerEnv();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret?.startsWith("sb_secret_"))
    throw new Error("Weekly report database is not configured");
  const client = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, secret, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      fetch: (url, init) =>
        fetch(url, { ...init, signal: AbortSignal.timeout(30_000) }),
    },
  });
  const result = await processWeeklyReports({
    queue: async () => {
      const { data, error } = await client.rpc("queue_weekly_reports", {
        send_hour: config.sendHour,
      });
      if (error) throw new Error("Weekly report queue unavailable");
      return data ?? 0;
    },
    claim: async () => {
      const { data, error } = await client.rpc("claim_weekly_report");
      if (error) throw new Error("Weekly report claim unavailable");
      return data?.[0] ?? null;
    },
    prepare: async (job) => {
      const { data, error } = await client.rpc("prepare_weekly_report", {
        job_id: job.job_id,
        claim_token: job.claim_token,
        frozen_payload: (job.provider_payload ??
          renderWeeklyReport(job, config)) as Json,
      });
      if (error) throw new Error("Weekly report preparation unavailable");
      return data;
    },
    send: (job) => sendWeeklyReport(job, config),
    finish: async (job, delivered) => {
      const { error } = await client.rpc("finish_weekly_report", {
        job_id: job.job_id,
        claim_token: job.claim_token,
        delivered,
      });
      if (error) throw new Error("Weekly report acknowledgement unavailable");
    },
  });
  return { configured: true, ...result };
}
