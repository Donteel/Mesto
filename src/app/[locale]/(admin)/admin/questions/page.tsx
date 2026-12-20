import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireStaff } from "@/features/admin/access";
import { staffCan } from "@/features/admin/roles";
import { readAdminQuestions } from "@/features/questions/data";
import { deleteItem, setStatus } from "@/features/questions/actions";
import { adminQuestionMessages as t } from "@/features/questions/messages";
import { QuickAction } from "@/features/admin/quick-action";

export const metadata: Metadata = {
  title: "Mesto · Admin",
  robots: { index: false, follow: false },
};

/** Everything is public at once; the team hides (or shows again) afterwards. */
function StatusButtons({
  locale,
  kind,
  id,
  current,
}: {
  locale: Locale;
  kind: "question" | "answer";
  id: string;
  current: string;
}) {
  const targets =
    current === "pending"
      ? (["published", "rejected"] as const)
      : current === "published"
        ? (["rejected"] as const)
        : (["published"] as const);
  return (
    <div className="flex flex-wrap gap-2">
      {targets.map((status) => (
        <QuickAction
          key={status}
          action={setStatus.bind(null, locale)}
          fields={{ kind, id, status }}
          variant={status === "published" ? "default" : "outline"}
          label={status === "published" ? t.show : t.hide}
          done={t.done}
          failed={t.failed}
        />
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
  const { client, role } = await requireStaff(locale, "questions.moderate");
  const canEdit = staffCan(role, "questions.edit");
  const { questions, pendingAnswers, recentAnswers } =
    await readAdminQuestions(client);
  const groups = (["pending", "published", "rejected"] as const)
    .map((status) => ({
      status,
      rows: questions.filter((row) => row.status === status),
    }))
    // Nothing waits for review any more, except items sent before the change.
    .filter((group) => group.status !== "pending" || group.rows.length > 0);
  const date = (value: string) =>
    new Intl.DateTimeFormat(locale === "he" ? "he-IL" : "ru-RU", {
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
        {canEdit && (
          <Link
            href={`/${locale}/admin/questions/new`}
            className="inline-flex min-h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
          >
            + {t.newQuestion}
          </Link>
        )}
      </div>

      {[
        { title: t.pendingAnswers, rows: pendingAnswers },
        { title: t.recentAnswers, rows: recentAnswers },
      ]
        .filter(
          (group) => group.rows.length > 0 || group.title === t.recentAnswers,
        )
        .map((group) => (
          <section key={group.title} className="space-y-3">
            <h2 className="text-xl font-semibold">
              {group.title} ({group.rows.length})
            </h2>
            {!group.rows.length && (
              <p className="text-sm text-foreground/60">{t.none}</p>
            )}
            {group.rows.map((row) => {
              const profile = row.profiles as { display_name: string } | null;
              const question = row.qa_questions as {
                title: string;
                slug: string;
                locale: string;
              } | null;
              return (
                <article
                  key={row.id}
                  className={`space-y-3 rounded-xl border border-border bg-surface p-5 ${row.status === "rejected" ? "opacity-60" : ""}`}
                >
                  <p className="text-sm text-foreground/65">
                    {row.author_kind === "user"
                      ? `${t.user}: ${row.user_name ?? "—"}`
                      : (profile?.display_name ?? t.master)}{" "}
                    · {date(row.created_at)} ·{" "}
                    {t.status[row.status as keyof typeof t.status]} ·{" "}
                    {canEdit ? (
                      <Link
                        href={`/${locale}/admin/questions/${row.question_id}`}
                        className="underline"
                      >
                        {question?.title}
                      </Link>
                    ) : (
                      <span dir="auto">{question?.title}</span>
                    )}
                  </p>
                  <p dir="auto" className="whitespace-pre-line">
                    {row.body}
                  </p>
                  <StatusButtons
                    locale={locale}
                    kind="answer"
                    id={row.id}
                    current={row.status}
                  />
                </article>
              );
            })}
          </section>
        ))}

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
                    {row.asked_by_team ? ` · ${t.team}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <StatusButtons
                    locale={locale}
                    kind="question"
                    id={row.id}
                    current={status}
                  />
                  {canEdit && (
                    <Link
                      href={`/${locale}/admin/questions/${row.id}`}
                      className="text-sm underline"
                    >
                      {t.edit}
                    </Link>
                  )}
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
                    <QuickAction
                      action={deleteItem.bind(null, locale)}
                      fields={{ kind: "question", id: row.id, questionId: "" }}
                      label={t.remove}
                      confirm={t.confirmRemove}
                      done={t.done}
                      failed={t.failed}
                    />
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
