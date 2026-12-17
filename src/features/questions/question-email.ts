import { z } from "zod";

/** One claimed email to the person who asked a question. */
export type QuestionEmailJob = {
  id: number;
  kind: "question_published" | "answer_published";
  recipient_email: string;
  locale: string;
  slug: string;
  title: string;
  has_answers: boolean;
};
type EmailConfig = { apiKey: string; from: string; siteUrl: string };

const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ]!,
  );

const copy = {
  ru: {
    published: {
      subject: "Ваш вопрос опубликован в Mesto",
      intro: "Ваш вопрос прошёл проверку и появился на сайте:",
      withAnswer: "На него уже есть ответ.",
      button: "Открыть вопрос",
    },
    answered: {
      subject: "На ваш вопрос ответили в Mesto",
      intro: "На ваш вопрос опубликован новый ответ:",
      button: "Посмотреть ответ",
    },
  },
  he: {
    published: {
      subject: "השאלה שלכם פורסמה ב-Mesto",
      intro: "השאלה שלכם עברה בדיקה ופורסמה באתר:",
      withAnswer: "כבר יש לה תשובה.",
      button: "לצפייה בשאלה",
    },
    answered: {
      subject: "קיבלתם תשובה לשאלה שלכם ב-Mesto",
      intro: "פורסמה תשובה חדשה לשאלה שלכם:",
      button: "לקריאת התשובה",
    },
  },
} as const;

export function renderQuestionEmail(
  job: QuestionEmailJob,
  config: EmailConfig,
) {
  if (
    !Number.isSafeInteger(job.id) ||
    (job.kind !== "question_published" && job.kind !== "answer_published") ||
    !z.email().safeParse(job.recipient_email).success ||
    !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(job.slug)
  )
    throw new Error("Invalid question email target");
  const he = job.locale === "he";
  const locale = he ? "he" : "ru";
  const url = new URL(`/${locale}/questions/${job.slug}`, config.siteUrl).href;
  const title = job.title.replace(/\s+/g, " ").trim().slice(0, 200);
  const text =
    job.kind === "question_published"
      ? copy[locale].published
      : copy[locale].answered;
  const extra =
    job.kind === "question_published" && job.has_answers
      ? copy[locale].published.withAnswer
      : "";
  return {
    from: `Mesto <${config.from}>`,
    to: [job.recipient_email],
    subject: text.subject,
    text: `${text.intro}\n«${title}»\n${extra ? `\n${extra}\n` : ""}\n${text.button}: ${url}`,
    html: `<!doctype html><html lang="${locale}" dir="${he ? "rtl" : "ltr"}"><body><p>${escapeHtml(text.intro)}</p><p><strong>${escapeHtml(title)}</strong></p>${extra ? `<p>${escapeHtml(extra)}</p>` : ""}<p><a href="${escapeHtml(url)}">${text.button}</a></p></body></html>`,
  };
}

export async function sendQuestionEmail(
  job: QuestionEmailJob,
  config: EmailConfig,
  transport: typeof fetch = fetch,
) {
  const response = await transport("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
      // A retry after a lost response does not send the same email twice.
      "Idempotency-Key": `question-email/${job.id}`,
    },
    body: JSON.stringify(renderQuestionEmail(job, config)),
    signal: AbortSignal.timeout(10_000),
    redirect: "error",
  });
  const body: unknown = await response.json().catch(() => null);
  if (
    !response.ok ||
    !z.object({ id: z.string().min(1) }).safeParse(body).success
  )
    throw new Error("Question email delivery failed");
}
