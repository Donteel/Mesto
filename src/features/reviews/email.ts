import { z } from "zod";
import {
  emailHighlight,
  emailParagraph,
  renderEmailLayout,
} from "@/features/email/layout";
import { slugPattern } from "@/features/profiles/slug";

/** One claimed email: a new review for a master, or the master's reply. */
export type ReviewEmailJob = {
  id: number;
  kind: string;
  recipient_email: string;
  locale: string;
  slug: string;
  master_name: string;
  author_name: string | null;
  rating: number;
  body: string;
};
type EmailConfig = { apiKey: string; from: string; siteUrl: string };

const copy = {
  ru: {
    new_review: {
      subject: "Новый отзыв на вашей странице Mesto",
      title: "У вас новый отзыв",
      intro: (job: ReviewEmailJob) =>
        `${job.author_name ?? "Клиент"}: ${job.rating} из 5`,
      button: "Открыть отзыв",
    },
    reply: {
      subject: "На ваш отзыв ответили в Mesto",
      title: "На ваш отзыв ответили",
      intro: (job: ReviewEmailJob) => `Ответ специалиста: ${job.master_name}`,
      button: "Посмотреть ответ",
    },
  },
  he: {
    new_review: {
      subject: "ביקורת חדשה בדף שלך ב-Mesto",
      title: "קיבלת ביקורת חדשה",
      intro: (job: ReviewEmailJob) =>
        `${job.author_name ?? "לקוח"}: ${job.rating} מתוך 5`,
      button: "לצפייה בביקורת",
    },
    reply: {
      subject: "התקבלה תגובה לביקורת שלך ב-Mesto",
      title: "התקבלה תגובה לביקורת שלך",
      intro: (job: ReviewEmailJob) => `תגובת בעל המקצוע: ${job.master_name}`,
      button: "לקריאת התגובה",
    },
  },
} as const;

export function renderReviewEmail(job: ReviewEmailJob, config: EmailConfig) {
  if (
    !Number.isSafeInteger(job.id) ||
    (job.kind !== "new_review" && job.kind !== "reply") ||
    !z.email().safeParse(job.recipient_email).success ||
    !slugPattern.test(job.slug)
  )
    throw new Error("Invalid review email target");
  const locale = job.locale === "he" ? "he" : "ru";
  const text = copy[locale][job.kind];
  const url = new URL(`/${locale}/p/${job.slug}?tab=reviews`, config.siteUrl)
    .href;
  const intro = text.intro(job).replace(/\s+/g, " ").trim();
  const body = job.body.replace(/\s+/g, " ").trim().slice(0, 300);
  return {
    from: `Mesto <${config.from}>`,
    to: [job.recipient_email],
    subject: text.subject,
    text: `${intro}\n${body ? `«${body}»\n` : ""}\n${text.button}: ${url}`,
    html: renderEmailLayout({
      locale,
      siteUrl: config.siteUrl,
      subject: text.subject,
      preheader: `${intro} ${body}`.trim(),
      title: text.title,
      body: emailParagraph(intro) + (body ? emailHighlight(locale, body) : ""),
      button: { label: text.button, url },
    }),
  };
}

export async function sendReviewEmail(
  job: ReviewEmailJob,
  config: EmailConfig,
  transport: typeof fetch = fetch,
) {
  const response = await transport("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
      // A retry after a lost response does not send the same email twice.
      "Idempotency-Key": `review-email/${job.id}`,
    },
    body: JSON.stringify(renderReviewEmail(job, config)),
    signal: AbortSignal.timeout(10_000),
    redirect: "error",
  });
  const body: unknown = await response.json().catch(() => null);
  if (
    !response.ok ||
    !z.object({ id: z.string().min(1) }).safeParse(body).success
  )
    throw new Error("Review email delivery failed");
}
