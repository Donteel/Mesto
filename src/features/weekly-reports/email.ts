import { z } from "zod";
import {
  emailHighlight,
  emailNote,
  emailParagraph,
  emailStats,
  renderEmailLayout,
} from "@/features/email/layout";
import {
  teamMessages,
  weekRange,
  weeklyDemand,
  weeklyNumbers,
  weeklyStatsSchema,
  weeklyTip,
} from "@/features/messages/team";

// Weekly report email: the same real numbers as the report in the team chat.
// Only weeks with activity are queued (see queue_weekly_reports).

export type WeeklyReportJob = {
  job_id: string;
  claim_token: string;
  recipient_email: string;
  locale: string;
  stats: unknown;
  provider_payload?: unknown;
};
export type WeeklyReportConfig = {
  apiKey: string;
  from: string;
  siteUrl: string;
  sendHour: number;
};

const optionalInt = (min: number, max: number, fallback: number) =>
  z.preprocess(
    (value) => (value === "" || value == null ? undefined : value),
    z.coerce.number().int().min(min).max(max).default(fallback),
  );
const configSchema = z.object({
  WEEKLY_REPORTS_ENABLED: z.literal("true"),
  RESEND_API_KEY: z.string().startsWith("re_").min(8),
  CHAT_EMAIL_FROM: z.email(),
  NEXT_PUBLIC_SITE_URL: z.url({ protocol: /^https?$/ }),
  WEEKLY_REPORTS_SEND_HOUR: optionalInt(0, 23, 9),
});
const providerPayloadSchema = z.object({
  from: z.string().min(1),
  to: z.array(z.email()).length(1),
  subject: z.string().min(1),
  text: z.string(),
  html: z.string(),
});

/** Off unless WEEKLY_REPORTS_ENABLED=true; throws on broken settings. */
export function weeklyReportConfig(
  env: Record<string, unknown>,
): WeeklyReportConfig | null {
  if (env.WEEKLY_REPORTS_ENABLED !== "true") return null;
  const parsed = configSchema.safeParse(env);
  if (!parsed.success) throw new Error("Weekly reports are not configured");
  return {
    apiKey: parsed.data.RESEND_API_KEY,
    from: parsed.data.CHAT_EMAIL_FROM,
    siteUrl: parsed.data.NEXT_PUBLIC_SITE_URL,
    sendHour: parsed.data.WEEKLY_REPORTS_SEND_HOUR,
  };
}

export const weeklyCopy = {
  ru: {
    subject: (views: number) =>
      `Ваша неделя на Mesto: ${views} ${plural(views, "просмотр", "просмотра", "просмотров")} страницы`,
    preheader:
      "Сколько раз вас видели в каталоге, открывали страницу и нажимали WhatsApp.",
    intro: (range: string) =>
      `Вот как клиенты находили вашу страницу за ${range}.`,
    button: "Открыть отчёт в чате",
    unsubscribe:
      "Такое письмо приходит раз в неделю, только если на неделе была активность. Отключить письма можно в настройках аккаунта.",
  },
  he: {
    subject: (views: number) => `השבוע שלך ב-Mesto: ${views} צפיות בדף`,
    preheader: "כמה פעמים ראו אותך בקטלוג, נכנסו לדף ולחצו על וואטסאפ.",
    intro: (range: string) => `כך לקוחות מצאו את הדף שלך בתאריכים ${range}.`,
    button: "לדוח בצ׳אט",
    unsubscribe:
      "המייל הזה נשלח פעם בשבוע, רק אם היתה פעילות. אפשר לכבות מיילים בהגדרות החשבון.",
  },
} as const;

function plural(n: number, one: string, few: string, many: string) {
  const ten = n % 10,
    hundred = n % 100;
  if (ten === 1 && hundred !== 11) return one;
  if (ten >= 2 && ten <= 4 && (hundred < 12 || hundred > 14)) return few;
  return many;
}

export function renderWeeklyReport(
  job: WeeklyReportJob,
  config: Pick<WeeklyReportConfig, "from" | "siteUrl">,
) {
  if (!z.email().safeParse(job.recipient_email).success)
    throw new Error("Invalid weekly report target");
  const stats = weeklyStatsSchema.parse(job.stats);
  const locale = job.locale === "he" ? "he" : "ru";
  const copy = weeklyCopy[locale];
  const team = teamMessages[locale];
  const range = weekRange(stats.week_start, locale);
  const numbers = weeklyNumbers(stats, locale);
  const demand = weeklyDemand(stats, locale);
  const tip = weeklyTip(stats, locale);
  const url = new URL(`/${locale}/messages`, config.siteUrl).href;
  const subject = copy.subject(stats.views);
  const html = renderEmailLayout({
    locale,
    siteUrl: config.siteUrl,
    subject,
    preheader: copy.preheader,
    title: team.weekTitle,
    body:
      emailParagraph(copy.intro(range)) +
      emailStats(locale, numbers) +
      (demand
        ? emailHighlight(locale, demand, { label: `📍 ${team.demandLabel}` })
        : "") +
      emailHighlight(locale, tip, { label: `💡 ${team.tipLabel}` }) +
      emailNote(team.honest) +
      emailNote(copy.unsubscribe),
    button: { label: copy.button, url },
  });
  const text = [
    `${team.weekTitle} · ${range}`,
    numbers
      .map(
        (item) =>
          `${item.label}: ${item.value}${item.delta ? ` (${item.delta})` : ""}`,
      )
      .join("\n"),
    demand ? `${team.demandLabel}: ${demand}` : null,
    `${team.tipLabel}: ${tip}`,
    team.honest,
    `${copy.button}: ${url}`,
    copy.unsubscribe,
  ]
    .filter(Boolean)
    .join("\n\n");
  return {
    from: `Mesto <${config.from}>`,
    to: [job.recipient_email],
    subject,
    text,
    html,
  };
}

export async function sendWeeklyReport(
  job: WeeklyReportJob,
  config: Pick<WeeklyReportConfig, "apiKey">,
  transport: typeof fetch = fetch,
) {
  const response = await transport("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `weekly-report/${job.job_id}`,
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
    throw new Error("Weekly report delivery failed");
}

type Dependencies = {
  queue: () => Promise<number>;
  claim: () => Promise<WeeklyReportJob | null>;
  prepare: (job: WeeklyReportJob) => Promise<unknown>;
  send: (job: WeeklyReportJob) => Promise<void>;
  finish: (job: WeeklyReportJob, delivered: boolean) => Promise<void>;
};
/** Queues the week when due, then sends at most `batch` emails per poll. */
export async function processWeeklyReports(deps: Dependencies, batch = 10) {
  const result = { queued: await deps.queue(), sent: 0, failed: 0, skipped: 0 };
  for (let index = 0; index < batch; index++) {
    const job = await deps.claim();
    if (!job) break;
    const frozen = await deps.prepare(job);
    if (!frozen) {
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
