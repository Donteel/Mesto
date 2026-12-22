"use client";
import { useActionState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { CategorySelect } from "@/features/categories/select";
import type { CategoryOption } from "@/features/categories/search";
import { answerQuestion, askQuestion } from "./actions";
import { questionMessages } from "./messages";
import { SECTIONS, type AnswerState, type AskState } from "./schema";

const field =
  "mt-2 w-full rounded-xl border border-border bg-background p-3 text-base";

export function AskForm({
  locale,
  categories,
}: {
  locale: Locale;
  categories: CategoryOption[];
}) {
  const t = questionMessages[locale];
  const [state, action, pending] = useActionState(
    askQuestion.bind(null, locale),
    { status: "idle" } satisfies AskState,
  );
  if (state.status === "sent")
    return (
      <div
        role="status"
        className="space-y-4 rounded-2xl border border-border bg-surface p-6"
      >
        <p className="text-lg font-medium">{t.askSent}</p>
        <div className="flex flex-wrap gap-4 text-sm">
          {state.slug && (
            <Link
              href={`/${locale}/questions/${state.slug}`}
              className="font-medium text-primary underline"
            >
              {t.openQuestion}
            </Link>
          )}
          <a
            href={`/${locale}/questions/ask`}
            className="text-primary underline"
          >
            {t.askAnother}
          </a>
          <Link
            href={`/${locale}/questions`}
            className="text-primary underline"
          >
            {t.backToList}
          </Link>
        </div>
      </div>
    );
  return (
    <form
      action={action}
      className="space-y-5 rounded-2xl border border-border bg-surface p-5 sm:p-6"
    >
      <label className="block text-sm font-medium">
        {t.askTitleLabel}
        <input
          name="title"
          required
          minLength={10}
          maxLength={200}
          dir="auto"
          className={field}
        />
        <span className="mt-1 block text-xs font-normal text-foreground/60">
          {t.askTitleHint}
        </span>
      </label>
      <label className="block text-sm font-medium">
        {t.askSectionLabel}
        <select name="section" defaultValue="other" className={field}>
          {SECTIONS.map((section) => (
            <option key={section} value={section}>
              {t.sections[section]}
            </option>
          ))}
        </select>
      </label>
      {categories.length > 0 && (
        <div className="text-sm font-medium">
          <label htmlFor="question-category">{t.askCategoryLabel}</label>
          <div className="mt-2">
            <CategorySelect
              locale={locale}
              id="question-category"
              name="category"
              emptyLabel={t.askCategoryAny}
              options={categories}
            />
          </div>
        </div>
      )}
      <label className="block text-sm font-medium">
        {t.askBodyLabel}
        <textarea
          name="body"
          rows={4}
          maxLength={3000}
          dir="auto"
          className={field}
        />
        <span className="mt-1 block text-xs font-normal text-foreground/60">
          {t.askBodyHint}
        </span>
      </label>
      <input
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute -start-[9999px] size-px opacity-0"
      />
      {state.status === "error" && state.error && (
        <p role="alert" className="text-sm text-danger">
          {t.askErrors[state.error]}
        </p>
      )}
      <p className="text-xs text-foreground/60">
        {t.rulesAgree}{" "}
        <Link href={`/${locale}/questions/rules`} className="underline">
          {t.rulesAgreeLink}
        </Link>
      </p>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? t.sending : t.askSend}
      </Button>
    </form>
  );
}

export function AnswerForm({
  locale,
  slug,
  questionId,
  again = false,
}: {
  locale: Locale;
  slug: string;
  questionId: string;
  /** The team may answer more than once: show the form again after sending. */
  again?: boolean;
}) {
  const t = questionMessages[locale];
  const [state, action, pending] = useActionState(
    answerQuestion.bind(null, locale, slug),
    { status: "idle" } satisfies AnswerState,
  );
  if (state.status === "sent" && !again)
    return (
      <p role="status" className="rounded-xl bg-muted p-4 text-sm">
        {t.answerSent}
      </p>
    );
  return (
    <form action={action} className="space-y-4">
      {state.status === "sent" && (
        <p role="status" className="rounded-xl bg-muted p-4 text-sm">
          {t.answerSent}
        </p>
      )}
      <input type="hidden" name="questionId" value={questionId} />
      <label className="block text-sm font-medium">
        {t.answerLabel}
        <textarea
          name="body"
          required
          minLength={20}
          maxLength={5000}
          rows={6}
          dir="auto"
          className={field}
        />
      </label>
      {state.status === "error" && state.error && (
        <p role="alert" className="text-sm text-danger">
          {t.answerErrors[state.error]}
        </p>
      )}
      <p className="text-xs text-foreground/60">
        {t.rulesAgree}{" "}
        <Link href={`/${locale}/questions/rules`} className="underline">
          {t.rulesAgreeLink}
        </Link>
      </p>
      <Button type="submit" disabled={pending}>
        {pending ? t.sending : t.send}
      </Button>
    </form>
  );
}
