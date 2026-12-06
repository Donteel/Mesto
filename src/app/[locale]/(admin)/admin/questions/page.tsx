import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireAdmin } from "@/features/admin/access";
import { readAdminQuestions } from "@/features/questions/data";
import { deleteItem, setStatus } from "@/features/questions/actions";
import { adminQuestionMessages as t } from "@/features/questions/messages";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Mesto · Admin",
  robots: { index: false, follow: false },
};

function StatusButtons({
  locale,
  kind,
  id,
}: {
  locale: Locale;
  kind: "question" | "answer";
  id: string;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {(["published", "rejected"] as const).map((status) => (
        <form key={status} action={setStatus.bind(null, locale)}>
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="status" value={status} />
          <Button
            type="submit"
            size="sm"
            variant={status === "published" ? "default" : "outline"}
          >
            {status === "published" ? "Опубликовать" : "Отклонить"}
          </Button>
        </form>
      ))}
    </div>
  );
}

export default async function AdminQuestionsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { client } = await requireAdmin(locale);
  const { questions, pendingAnswers } = await readAdminQuestions(client);
  const groups = (["pending", "published", "rejected"] as const).map(
    (status) => ({
      status,
      rows: questions.filter((row) => row.status === status),
    }),
  );
  const date = (value: string) =>
    new Intl.DateTimeFormat("ru-RU", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jerusalem",
    }).format(new Date(value));
  return (
    <section className="space-y-8 py-8 sm:py-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold">{t.title}</h1>
        <Link
          href={`/${locale}/admin/questions/new`}
          className="inline-flex min-h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
        >
          + {t.newQuestion}
        </Link>
      </div>
      <p className="max-w-3xl text-sm leading-relaxed text-foreground/70">
        {t.hint}
      </p>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">
          {t.pendingAnswers} ({pendingAnswers.length})
        </h2>
        {!pendingAnswers.length && (
          <p className="text-sm text-foreground/60">{t.none}</p>
        )}
        {pendingAnswers.map((row) => {
          const profile = row.profiles as { display_name: string } | null;
          const question = row.qa_questions as { title: string } | null;
          return (
            <article
              key={row.id}
              className="space-y-3 rounded-xl border border-border bg-surface p-5"
            >
              <p className="text-sm text-foreground/65">
                {profile?.display_name ?? t.master} · {date(row.created_at)} ·{" "}
                <Link
                  href={`/${locale}/admin/questions/${row.question_id}`}
                  className="underline"
                >
                  {question?.title}
                </Link>
              </p>
              <p dir="auto" className="whitespace-pre-line">
                {row.body}
              </p>
              <StatusButtons locale={locale} kind="answer" id={row.id} />
            </article>
          );
        })}
      </section>

      {groups.map(({ status, rows }) => (
        <section key={status} className="space-y-3">
          <h2 className="text-xl font-semibold">
            {status === "pending"
              ? t.pendingQuestions
              : status === "published"
                ? t.published
                : t.rejected}{" "}
            ({rows.length})
          </h2>
          {!rows.length && (
            <p className="text-sm text-foreground/60">{t.none}</p>
          )}
          <ul className="divide-y divide-border rounded-xl border border-border bg-surface">
            {rows.map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <div className="min-w-0">
                  <p dir="auto" className="font-medium">
                    {row.title}
                  </p>
                  <p className="text-xs text-foreground/60">
                    {row.locale.toUpperCase()} · {date(row.created_at)} ·{" "}
                    {t.answers}: {row.answer_count}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {status === "pending" && (
                    <StatusButtons
                      locale={locale}
                      kind="question"
                      id={row.id}
                    />
                  )}
                  <Link
                    href={`/${locale}/admin/questions/${row.id}`}
                    className="text-sm underline"
                  >
                    {t.edit}
                  </Link>
                  {status === "published" && (
                    <Link
                      href={`/${row.locale}/questions/${row.slug}`}
                      target="_blank"
                      className="text-sm underline"
                    >
                      {t.open}
                    </Link>
                  )}
                  {status === "rejected" && (
                    <form action={deleteItem.bind(null, locale)}>
                      <input type="hidden" name="kind" value="question" />
                      <input type="hidden" name="id" value={row.id} />
                      <input type="hidden" name="questionId" value="" />
                      <Button type="submit" size="sm" variant="outline">
                        {t.remove}
                      </Button>
                    </form>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  );
}
