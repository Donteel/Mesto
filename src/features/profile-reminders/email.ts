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
    preheader: "Осталось несколько шагов, чтобы клиенты нашли вас в каталоге.",
    title: "Ваша страница почти готова",
    greeting: (name: string) =>
      name ? `Здравствуйте, ${name}!` : "Здравствуйте!",
    intro:
      "Вы начали создавать страницу специалиста в Mesto, но пока не опубликовали её. Клиенты ещё не могут найти вас в каталоге и написать вам.",
    stepsTitle: "Осталось несколько шагов:",
    steps: [
      "Проверьте имя и описание",
      "Укажите вид услуг и район работы",
      "Добавьте фото своих работ",
      "Нажмите «Сделать профиль видимым»",
    ],
    button: "Завершить страницу",
  },
  he: {
    subject: "הדף שלכם ב-Mesto עדיין לא גלוי ללקוחות",
    preheader: "נשארו כמה צעדים כדי שלקוחות ימצאו אתכם בקטלוג.",
    title: "הדף שלכם כמעט מוכן",
    greeting: (name: string) => (name ? `שלום ${name},` : "שלום,"),
    intro:
      "התחלתם ליצור דף בעל מקצוע ב-Mesto, אבל עדיין לא פרסמתם אותו. לקוחות עדיין לא יכולים למצוא אתכם בקטלוג ולכתוב לכם.",
    stepsTitle: "נשארו כמה צעדים:",
    steps: [
      "בדקו את השם והתיאור",
      "ציינו את סוג השירות ואזור העבודה",
      "הוסיפו תמונות של העבודות שלכם",
      "לחצו על «הפיכת הפרופיל לגלוי»",
    ],
    button: "להשלמת הדף",
  },
} as const;

// Site palette "sky" (the default theme) and the header logo. Email clients
// ignore SVG and web fonts, so the logo is a PNG served from /email/.
const ink = "#283e50";
const primary = "#376b94";
const font = `'Segoe UI',Arial,Helvetica,sans-serif`;

export function renderProfileReminder(
  job: ProfileReminderJob,
  config: Pick<ReminderConfig, "from" | "siteUrl">,
) {
  if (!z.email().safeParse(job.recipient_email).success)
    throw new Error("Invalid reminder target");
  const locale = job.locale === "he" ? "he" : "ru";
  const copy = reminderCopy[locale];
  const name = job.name.replace(/\s+/g, " ").trim().slice(0, 100);
  const site = new URL(config.siteUrl);
  const url = new URL(`/${locale}/dashboard`, site).href;
  const home = new URL(`/${locale}`, site).href;
  const logo = new URL("/email/mesto-logo.png", site).href;
  const greeting = copy.greeting(name);
  const dir = locale === "he" ? "rtl" : "ltr";
  const align = locale === "he" ? "right" : "left";
  const e = escapeHtml;
  const steps = copy.steps
    .map(
      (step, index) =>
        `<tr><td width="36" valign="top" style="padding:0 0 12px"><div style="width:26px;height:26px;border-radius:13px;background:#e4eff7;color:${primary};font:600 14px/26px ${font};text-align:center">${index + 1}</div></td><td valign="top" style="padding:3px 0 12px;font:15px/1.45 ${font};color:${ink};text-align:${align}">${e(step)}</td></tr>`,
    )
    .join("");
  const html = `<!doctype html><html lang="${locale}" dir="${dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${e(copy.subject)}</title></head><body style="margin:0;padding:0;background:#f3f8fc;-webkit-text-size-adjust:100%"><div style="display:none;max-height:0;overflow:hidden;opacity:0">${e(copy.preheader)}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f3f8fc"><tr><td align="center" style="padding:32px 16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" dir="${dir}" style="max-width:560px"><tr><td style="padding:0 8px 20px;text-align:${align}"><a href="${e(home)}" style="text-decoration:none"><img src="${e(logo)}" width="120" height="32" alt="mesto." style="display:inline-block;border:0;width:120px;height:32px"></a></td></tr><tr><td style="background:#ffffff;border:1px solid #d4e2ed;border-radius:20px;padding:32px 28px;text-align:${align}"><h1 style="margin:0 0 20px;font:600 26px/1.2 ${font};letter-spacing:-0.02em;color:${ink}">${e(copy.title)}</h1><p style="margin:0 0 12px;font:16px/1.6 ${font};color:${ink}">${e(greeting)}</p><p style="margin:0 0 24px;font:16px/1.6 ${font};color:${ink}">${e(copy.intro)}</p><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f3f8fc;border-radius:16px"><tr><td style="padding:20px 20px 8px"><p style="margin:0 0 14px;font:600 15px/1.4 ${font};color:${ink};text-align:${align}">${e(copy.stepsTitle)}</p><table role="presentation" cellpadding="0" cellspacing="0" border="0" dir="${dir}">${steps}</table></td></tr></table><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 0"><tr><td style="border-radius:12px;background:${primary}"><a href="${e(url)}" style="display:inline-block;padding:14px 28px;font:600 16px/1.2 ${font};color:#ffffff;text-decoration:none;border-radius:12px">${e(copy.button)}</a></td></tr></table></td></tr><tr><td style="padding:20px 8px 0;text-align:center;font:13px/1.5 ${font};color:#6b8094"><a href="${e(home)}" style="color:#6b8094;text-decoration:none">${e(site.host)}</a></td></tr></table></td></tr></table></body></html>`;
  const text = [
    greeting,
    copy.intro,
    [copy.stepsTitle, ...copy.steps.map((step, i) => `${i + 1}. ${step}`)].join(
      "\n",
    ),
    `${copy.button}: ${url}`,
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
