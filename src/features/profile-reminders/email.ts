import { z } from "zod";

// One-time reminder to finish and publish a specialist page that was started
// but never made visible. Sent through the same provider as chat emails.

export type ProfileReminderJob = {
  job_id: string;
  claim_token: string;
  recipient_email: string;
  locale: string;
  name: string;
  provider_payload?: unknown;
};
export type ReminderConfig = {
  apiKey: string;
  from: string;
  siteUrl: string;
  minAgeDays: number;
  dailyLimit: number;
};

// Compose passes unset values as "": treat them as "use the default".
const optionalInt = (min: number, max: number, fallback: number) =>
  z.preprocess(
    (value) => (value === "" || value == null ? undefined : value),
    z.coerce.number().int().min(min).max(max).default(fallback),
  );
const configSchema = z.object({
  PROFILE_REMINDERS_ENABLED: z.literal("true"),
  RESEND_API_KEY: z.string().startsWith("re_").min(8),
  CHAT_EMAIL_FROM: z.email(),
  NEXT_PUBLIC_SITE_URL: z.url({ protocol: /^https?$/ }),
  PROFILE_REMINDERS_MIN_AGE_DAYS: optionalInt(0, 60, 2),
  PROFILE_REMINDERS_DAILY_LIMIT: optionalInt(1, 1000, 50),
});
const providerPayloadSchema = z.object({
  from: z.string().min(1),
  to: z.array(z.email()).length(1),
  subject: z.string().min(1),
  text: z.string(),
  html: z.string(),
});

/** Off unless PROFILE_REMINDERS_ENABLED=true; throws on broken settings. */
export function reminderConfig(
  env: Record<string, unknown>,
): ReminderConfig | null {
  if (env.PROFILE_REMINDERS_ENABLED !== "true") return null;
  const parsed = configSchema.safeParse(env);
  if (!parsed.success) throw new Error("Profile reminders are not configured");
  return {
    apiKey: parsed.data.RESEND_API_KEY,
    from: parsed.data.CHAT_EMAIL_FROM,
    siteUrl: parsed.data.NEXT_PUBLIC_SITE_URL,
    minAgeDays: parsed.data.PROFILE_REMINDERS_MIN_AGE_DAYS,
    dailyLimit: parsed.data.PROFILE_REMINDERS_DAILY_LIMIT,
  };
}

const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ]!,
  );

export const reminderCopy = {
  ru: {
    subject: "Ваша страница в Mesto ещё не видна клиентам",
    greeting: (name: string) =>
      name ? `Здравствуйте, ${name}!` : "Здравствуйте!",
    paragraphs: [
      "Вы начали создавать свою страницу специалиста в Mesto, но пока не опубликовали её. Поэтому клиенты не могут найти вас в каталоге и связаться с вами.",
      "Осталось немного: проверьте имя, описание, вид услуг и район работы, добавьте фото и нажмите «Сделать профиль видимым».",
    ],
    button: "Завершить страницу",
    footer:
      "Это разовое напоминание: больше писем об этом не будет. Вы получили его, потому что зарегистрировались в Mesto и начали создавать страницу.",
  },
  he: {
    subject: "הדף שלכם ב-Mesto עדיין לא גלוי ללקוחות",
    greeting: (name: string) => (name ? `שלום ${name},` : "שלום,"),
    paragraphs: [
      "התחלתם ליצור את דף בעל המקצוע שלכם ב-Mesto, אבל עדיין לא פרסמתם אותו. לכן לקוחות לא יכולים למצוא אתכם בקטלוג וליצור איתכם קשר.",
      "נשאר עוד קצת: בדקו את השם, התיאור, סוג השירות ואזור העבודה, הוסיפו תמונות ולחצו על «הפיכת הפרופיל לגלוי».",
    ],
    button: "להשלמת הדף",
    footer:
      "זוהי תזכורת חד־פעמית: לא יישלחו מיילים נוספים בנושא. קיבלתם אותה כי נרשמתם ל-Mesto והתחלתם ליצור דף.",
  },
} as const;

export function renderProfileReminder(
  job: ProfileReminderJob,
  config: Pick<ReminderConfig, "from" | "siteUrl">,
) {
  if (!z.email().safeParse(job.recipient_email).success)
    throw new Error("Invalid reminder target");
  const locale = job.locale === "he" ? "he" : "ru";
  const copy = reminderCopy[locale];
  const name = job.name.replace(/\s+/g, " ").trim().slice(0, 100);
  const url = new URL(`/${locale}/dashboard`, config.siteUrl).href;
  const greeting = copy.greeting(name);
  const dir = locale === "he" ? "rtl" : "ltr";
  const align = locale === "he" ? "right" : "left";
  const paragraph = (text: string) =>
    `<p style="margin:0 0 16px;font-size:16px;line-height:1.5;color:#1f2a24">${escapeHtml(text)}</p>`;
  const html = `<!doctype html><html lang="${locale}" dir="${dir}"><body style="margin:0;padding:0;background:#f5f3ee"><div style="max-width:560px;margin:0 auto;padding:32px 24px;font-family:Arial,Helvetica,sans-serif;text-align:${align}" dir="${dir}"><p style="margin:0 0 24px;font-size:22px;font-weight:bold;color:#245C46">Mesto</p>${paragraph(greeting)}${copy.paragraphs.map(paragraph).join("")}<p style="margin:24px 0"><a href="${escapeHtml(url)}" style="display:inline-block;padding:12px 22px;border-radius:10px;background:#245C46;color:#ffffff;font-size:16px;font-weight:bold;text-decoration:none">${escapeHtml(copy.button)}</a></p><p style="margin:32px 0 0;font-size:13px;line-height:1.5;color:#6b746f">${escapeHtml(copy.footer)}</p></div></body></html>`;
  const text = [
    greeting,
    ...copy.paragraphs,
    `${copy.button}: ${url}`,
    copy.footer,
  ].join("\n\n");
  return {
    from: `Mesto <${config.from}>`,
    to: [job.recipient_email],
    subject: copy.subject,
    text,
    html,
  };
}

export async function sendProfileReminder(
  job: ProfileReminderJob,
  config: Pick<ReminderConfig, "apiKey">,
  transport: typeof fetch = fetch,
) {
  const response = await transport("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `profile-reminder/${job.job_id}`,
    },
    body: JSON.stringify(providerPayloadSchema.parse(job.provider_payload)),
    signal: AbortSignal.timeout(10_000),
    redirect: "error",
  });
  const body: unknown = await response.json().catch(() => null);
  if (
    !response.ok ||
    !z.object({ id: z.string().min(1) }).safeParse(body).success
  )
    throw new Error("Profile reminder delivery failed");
}

type ReminderDependencies = {
  claim: () => Promise<ProfileReminderJob | null>;
  prepare: (job: ProfileReminderJob) => Promise<unknown>;
  send: (job: ProfileReminderJob) => Promise<void>;
  finish: (job: ProfileReminderJob, delivered: boolean) => Promise<void>;
};
/** Sends at most `batch` reminders per poll. */
export async function processProfileReminders(
  deps: ReminderDependencies,
  batch = 5,
) {
  const result = { sent: 0, failed: 0, skipped: 0 };
  for (let index = 0; index < batch; index++) {
    const job = await deps.claim();
    if (!job) break;
    const frozen = await deps.prepare(job);
    if (!frozen) {
      // Published or account changed meanwhile: the next claim closes it.
      await deps.finish(job, false);
      result.skipped++;
      continue;
    }
    let delivered = false;
    try {
      await deps.send({ ...job, provider_payload: frozen });
      delivered = true;
    } catch {
      // Provider responses can include addresses: never forward them to logs.
    }
    await deps.finish(job, delivered);
    if (delivered) result.sent++;
    else result.failed++;
  }
  return result;
}
