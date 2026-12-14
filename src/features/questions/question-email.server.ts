import "server-only";
import { createClient } from "@supabase/supabase-js";
import { chatEmailConfig } from "@/features/messages/email";
import { getServerEnv } from "@/lib/env";
import type { Database } from "@/types/database";
import { sendQuestionEmail, type QuestionEmailJob } from "./question-email";

/** Emails askers about their published question and new answers. */
export async function runQuestionEmails() {
  // Same Resend settings as the chat emails.
  const config = chatEmailConfig(process.env);
  const env = getServerEnv();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret?.startsWith("sb_secret_"))
    throw new Error("Question email database is not configured");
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
  const claimed = await client.rpc("claim_qa_question_emails");
  if (claimed.error) throw new Error("Question email claim unavailable");
  let sent = 0;
  let failed = 0;
  for (const job of (claimed.data ?? []) as QuestionEmailJob[]) {
    try {
      await sendQuestionEmail(job, config);
    } catch {
      // Lease expiry retries it later. Never log the address.
      failed++;
      continue;
    }
    sent++;
    const done = await client.rpc("finish_qa_question_email", {
      email_id: job.id,
    });
    if (done.error)
      throw new Error("Question email acknowledgement unavailable");
  }
  return { sent, failed };
}
