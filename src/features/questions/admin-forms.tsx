"use client";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { saveAnswer, saveQuestion } from "./actions";
import { adminQuestionMessages as t, questionMessages } from "./messages";
import { SECTIONS, type AdminState } from "./schema";

const field =
  "mt-2 w-full rounded-md border border-border bg-background p-3 text-base";
type Option = { code: string; label: string };
type Question = {
  id: string;
  slug: string;
  locale: string;
  topic: string | null;
  section: string;
  title: string;
  body: string;
  category_code: string | null;
  city_code: string | null;
  status: string;
};

function Feedback({ state }: { state: AdminState }) {
  return (
    <div role="status" aria-live="polite" className="text-sm">
      {state.status === "saved" && <p className="text-primary">{t.saved}</p>}
      {state.status === "error" && state.error && (
        <p className="text-danger">{t.errors[state.error]}</p>
      )}
    </div>
  );
}

export function QuestionEditor({
  locale,
  question,
  categories,
  cities,
  suggestedSlug,
}: {
  locale: Locale;
  question: Question | null;
  categories: Option[];
  cities: Option[];
  suggestedSlug?: string;
}) {
  const [state, action, pending] = useActionState(
    saveQuestion.bind(null, locale),
    { status: "idle" } satisfies AdminState,
  );
  const sections = questionMessages.ru.sections;
  return (
    <form
      action={action}
      className="grid gap-4 rounded-xl border border-border bg-surface p-5 sm:grid-cols-2"
    >
      <input type="hidden" name="id" value={question?.id ?? ""} />
      <label className="text-sm sm:col-span-2">
        {t.fields.title}
        <input
          name="title"
          required
          minLength={10}
          maxLength={200}
          dir="auto"
          defaultValue={question?.title}
          className={field}
        />
      </label>
      <label className="text-sm sm:col-span-2">
        {t.fields.body}
        <textarea
          name="body"
          rows={3}
          maxLength={3000}
          dir="auto"
          defaultValue={question?.body}
          className={field}
        />
      </label>
      <label className="text-sm">
        {t.fields.slug}
        <input
          name="slug"
          required
          dir="ltr"
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
          defaultValue={question?.slug ?? suggestedSlug}
          className={field}
        />
      </label>
      <label className="text-sm">
        {t.fields.topic}
        <input
          name="topic"
          dir="ltr"
          pattern="([a-z0-9]+(-[a-z0-9]+)*)?"
          defaultValue={question?.topic ?? ""}
          className={field}
        />
      </label>
      <label className="text-sm">
        {t.fields.locale}
        <select
          name="locale"
          defaultValue={question?.locale ?? "ru"}
          className={field}
        >
          <option value="ru">Русский</option>
          <option value="he">Иврит</option>
        </select>
      </label>
      <label className="text-sm">
        {t.fields.section}
        <select
          name="section"
          defaultValue={question?.section ?? "other"}
          className={field}
        >
          {SECTIONS.map((section) => (
            <option key={section} value={section}>
              {sections[section]}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm">
        {t.fields.category}
        <select
          name="category"
          defaultValue={question?.category_code ?? ""}
          className={field}
        >
          <option value="">{t.fields.none}</option>
          {categories.map((row) => (
            <option key={row.code} value={row.code}>
              {row.label}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm">
        {t.fields.city}
        <select
          name="city"
          defaultValue={question?.city_code ?? ""}
          className={field}
        >
          <option value="">{t.fields.none}</option>
          {cities.map((row) => (
            <option key={row.code} value={row.code}>
              {row.label}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm">
        {t.fields.status}
        <select
          name="status"
          defaultValue={question?.status ?? "published"}
          className={field}
        >
          {(["pending", "published", "rejected"] as const).map((status) => (
            <option key={status} value={status}>
              {t.status[status]}
            </option>
          ))}
        </select>
      </label>
      <div className="flex items-end gap-4 sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {t.save}
        </Button>
        <Feedback state={state} />
      </div>
    </form>
  );
}

export function AnswerEditor({
  locale,
  questionId,
  answer,
}: {
  locale: Locale;
  questionId: string;
  answer: { id: string; body: string; status: string } | null;
}) {
  const [state, action, pending] = useActionState(
    saveAnswer.bind(null, locale),
    { status: "idle" } satisfies AdminState,
  );
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="id" value={answer?.id ?? ""} />
      <input type="hidden" name="questionId" value={questionId} />
      <label className="block text-sm">
        {t.answerText}
        <textarea
          name="body"
          required
          minLength={20}
          maxLength={5000}
          rows={answer ? 6 : 8}
          dir="auto"
          defaultValue={answer?.body}
          className={field}
        />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <select
          name="status"
          defaultValue={answer?.status ?? "published"}
          aria-label={t.fields.status}
          className="rounded-md border border-border bg-background p-2 text-sm"
        >
          {(["pending", "published", "rejected"] as const).map((status) => (
            <option key={status} value={status}>
              {t.status[status]}
            </option>
          ))}
        </select>
        <Button type="submit" disabled={pending}>
          {answer ? t.save : t.publishAnswer}
        </Button>
        <Feedback state={state} />
      </div>
    </form>
  );
}
