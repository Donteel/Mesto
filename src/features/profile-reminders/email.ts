import { z } from "zod";
import {
  emailParagraph,
  emailSteps,
  renderEmailLayout,
} from "@/features/email/layout";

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
  const html = renderEmailLayout({
    locale,
    siteUrl: config.siteUrl,
    subject: copy.subject,
    preheader: copy.preheader,
    title: copy.title,
    body:
      emailParagraph(greeting) +
      emailParagraph(copy.intro) +
      emailSteps(locale, copy.stepsTitle, copy.steps),
    button: { label: copy.button, url },
  });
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
