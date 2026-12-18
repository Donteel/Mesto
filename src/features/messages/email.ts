import { z } from "zod";
import {
  emailHighlight,
  emailNote,
  renderEmailLayout,
} from "@/features/email/layout";

export type ChatEmailJob = {
  job_id: string;
  claim_token: string;
  thread_id: string;
  recipient_email: string;
  locale: string;
  customer_name: string;
  provider_payload?: unknown;
};
type EmailConfig = { apiKey: string; from: string; siteUrl: string };
const configSchema = z.object({
  RESEND_API_KEY: z.string().startsWith("re_").min(8),
  CHAT_EMAIL_FROM: z.email(),
  NEXT_PUBLIC_SITE_URL: z.url({ protocol: /^https?$/ }),
});
const providerPayloadSchema = z.object({
  from: z.string().min(1),
  to: z.array(z.email()).length(1),
  subject: z.string().min(1),
  text: z.string(),
  html: z.string(),
});
export function chatEmailConfig(env: Record<string, unknown>): EmailConfig {
  const parsed = configSchema.safeParse(env);
  if (!parsed.success) throw new Error("Chat email is not configured");
  return {
    apiKey: parsed.data.RESEND_API_KEY,
    from: parsed.data.CHAT_EMAIL_FROM,
    siteUrl: parsed.data.NEXT_PUBLIC_SITE_URL,
  };
}
const chatCopy = {
  ru: {
    subject: "Вам написали в Mesto",
    preheader: (name: string) =>
      `Новое сообщение от ${name}. Ответьте в Mesto.`,
    title: "У вас новое сообщение",
    intro: (name: string) => `Новое сообщение от ${name}.`,
    from: "Кто написал",
    note: "Клиенты чаще выбирают того, кто отвечает первым.",
    button: "Открыть переписку",
  },
  he: {
    subject: "קיבלתם הודעה ב-Mesto",
    preheader: (name: string) => `יש לכם הודעה חדשה מאת ${name}.`,
    title: "יש לכם הודעה חדשה",
    intro: (name: string) => `יש לכם הודעה חדשה מאת ${name}.`,
    from: "מי כתב",
    note: "לקוחות בוחרים לרוב במי שעונה ראשון.",
    button: "פתיחת השיחה",
  },
} as const;

export function renderChatEmail(job: ChatEmailJob, config: EmailConfig) {
  if (
    !z.uuid().safeParse(job.thread_id).success ||
    !z.email().safeParse(job.recipient_email).success
  )
    throw new Error("Invalid chat email target");
  const locale = job.locale === "he" ? "he" : "ru";
  const copy = chatCopy[locale];
  const url = new URL(`/${locale}/messages/${job.thread_id}`, config.siteUrl)
    .href;
  const name = job.customer_name.replace(/\s+/g, " ").trim().slice(0, 100);
  const intro = copy.intro(name);
  const html = renderEmailLayout({
    locale,
    siteUrl: config.siteUrl,
    subject: copy.subject,
    preheader: copy.preheader(name),
    title: copy.title,
    body:
      emailHighlight(locale, name, {
        label: copy.from,
        initial: Array.from(name)[0]?.toUpperCase() ?? "",
      }) + emailNote(copy.note),
    button: { label: copy.button, url },
  });
  return {
    from: `Mesto <${config.from}>`,
    to: [job.recipient_email],
    subject: copy.subject,
    text: `${intro}\n\n${copy.button}: ${url}`,
    html,
  };
}

export async function sendChatEmail(
  job: ChatEmailJob,
  config: EmailConfig,
  transport: typeof fetch = fetch,
) {
  const response = await transport("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `chat-email/${job.job_id}`,
    },
    body: JSON.stringify(
      providerPayloadSchema.parse(
        job.provider_payload ?? renderChatEmail(job, config),
      ),
    ),
    signal: AbortSignal.timeout(10_000),
    redirect: "error",
  });
  const body: unknown = await response.json().catch(() => null);
  if (
    !response.ok ||
    !z.object({ id: z.string().min(1) }).safeParse(body).success
  )
    throw new Error("Chat email delivery failed");
}

type EmailDependencies = {
  claim: () => Promise<ChatEmailJob | null>;
  isCurrent: (job: ChatEmailJob) => Promise<boolean>;
  send: (job: ChatEmailJob) => Promise<void>;
  finish: (job: ChatEmailJob, delivered: boolean) => Promise<void>;
};
export async function processChatEmails(deps: EmailDependencies) {
  const result = { sent: 0, failed: 0, skipped: 0 };
  for (let index = 0; index < 10; index++) {
    const job = await deps.claim();
    if (!job) break;
    if (!(await deps.isCurrent(job))) {
      await deps.finish(job, false);
      result.skipped++;
      continue;
    }
    let delivered = false;
    try {
      await deps.send(job);
      delivered = true;
    } catch {
      // Provider responses can include addresses: never forward them to logs.
    }
    // An acknowledgement failure must propagate. The lease will expire and the
    // next attempt will use the same provider key, including after a restart.
    await deps.finish(job, delivered);
    if (delivered) result.sent++;
    else result.failed++;
  }
  return result;
}
