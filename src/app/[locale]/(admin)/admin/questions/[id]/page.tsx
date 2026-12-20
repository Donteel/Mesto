import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { requireStaff } from "@/features/admin/access";
import {
  readAdminQuestion,
  readQuestionLabels,
} from "@/features/questions/data";
import { AnswerEditor, QuestionEditor } from "@/features/questions/admin-forms";
import { deleteItem } from "@/features/questions/actions";
import { adminQuestionMessages as t } from "@/features/questions/messages";
import { QuickAction } from "@/features/admin/quick-action";

export const metadata: Metadata = {
  title: "Mesto · Admin",
  robots: { index: false, follow: false },
};

export default async function AdminQuestionPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale) || !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { client } = await requireStaff(locale, "questions.edit");
  const [data, labels] = await Promise.all([
    readAdminQuestion(client, id),
    readQuestionLabels("ru"),
  ]);
  if (!data) notFound();
  const { question, answers } = data;
  return (
    <section className="space-y-8 py-8 sm:py-12">
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <Link href={`/${locale}/admin/questions`} className="underline">
          {t.back}
        </Link>
        {question.status === "published" && (
          <Link
            href={`/${question.locale}/questions/${question.slug}`}
            target="_blank"
            className="underline"
          >
            {t.open}
          </Link>
        )}
      </div>
      <h1 dir="auto" className="text-3xl font-semibold">
        {question.title}
      </h1>
      <QuestionEditor
        locale={locale}
        question={question}
        categories={labels.categories}
        cities={labels.cities}
      />

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">
          {t.answers} ({answers.length})
        </h2>
        {answers.map((answer) => {
          const profile = answer.profiles as {
            display_name: string;
            slug: string;
          } | null;
          return (
            <article
              key={answer.id}
              className="space-y-3 rounded-xl border border-border bg-surface p-5"
            >
              <p className="text-sm font-medium">
                {answer.author_kind === "team"
                  ? t.team
                  : answer.author_kind === "user"
                    ? `${t.user}: ${answer.user_name ?? "—"}`
                    : `${t.master}: ${profile?.display_name ?? ""}`}{" "}
                · {t.status[answer.status as keyof typeof t.status]}
              </p>
              <AnswerEditor
                locale={locale}
                questionId={question.id}
                answer={answer}
              />
              <details className="text-sm">
                <summary className="cursor-pointer underline">
                  {t.remove}
                </summary>
                <div className="mt-2 flex items-center gap-3">
                  <span>{t.confirmRemove}</span>
                  <QuickAction
                    action={deleteItem.bind(null, locale)}
                    fields={{
                      kind: "answer",
                      id: answer.id,
                      questionId: question.id,
                    }}
                    label={t.remove}
                    done={t.done}
                    failed={t.failed}
                  />
                </div>
              </details>
            </article>
          );
        })}
        <article className="space-y-3 rounded-xl border border-dashed border-border bg-surface p-5">
          <h3 className="font-semibold">{t.addAnswer}</h3>
          <AnswerEditor
            locale={locale}
            questionId={question.id}
            answer={null}
          />
        </article>
      </section>

      <details className="text-sm">
        <summary className="cursor-pointer underline">
          {t.remove}: {t.fields.title.toLowerCase()}
        </summary>
        <div className="mt-2 flex items-center gap-3">
          <span>{t.confirmRemove}</span>
          <QuickAction
            action={deleteItem.bind(null, locale)}
            fields={{ kind: "question", id: question.id, questionId: "" }}
            label={t.remove}
            done={t.done}
            failed={t.failed}
          />
        </div>
      </details>
    </section>
  );
}
