import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getServerEnv } from "@/lib/env";
import type { Database, Json } from "@/types/database";
import {
  chatEmailConfig,
  processChatEmails,
  renderChatEmail,
  sendChatEmail,
} from "./email";

export async function runChatEmails() {
  // Validate all configuration before claiming a job.
  const config = chatEmailConfig(process.env);
  const env = getServerEnv();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret?.startsWith("sb_secret_"))
    throw new Error("Chat email database is not configured");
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
  return processChatEmails({
    claim: async () => {
      const { data, error } = await client.rpc("claim_chat_email");
      if (error) throw new Error("Chat email claim unavailable");
      return data?.[0] ?? null;
    },
    isCurrent: async (job) => {
      const { data, error } = await client.rpc("chat_email_is_current", {
        job_id: job.job_id,
        claim_token: job.claim_token,
      });
      if (error) throw new Error("Chat email validation unavailable");
      return data === true;
    },
    send: async (job) => {
      const { data, error } = await client.rpc("prepare_chat_email", {
        job_id: job.job_id,
        claim_token: job.claim_token,
        frozen_payload: (job.provider_payload ??
          renderChatEmail(job, config)) as Json,
      });
      if (error || !data) throw new Error("Chat email preparation unavailable");
      await sendChatEmail({ ...job, provider_payload: data }, config);
    },
    finish: async (job, delivered) => {
      const { error } = await client.rpc("finish_chat_email", {
        job_id: job.job_id,
        claim_token: job.claim_token,
        delivered,
      });
      if (error) throw new Error("Chat email acknowledgement unavailable");
    },
  });
}
