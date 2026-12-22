import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { questionMessages } from "@/features/questions/messages";
import type { FeedQuestion } from "@/features/questions/selection";
import { feedMessages } from "./messages";
import "./feed.css";

/** A question from "Вопросы и ответы"; the whole card opens its own page. */
export function QuestionCard({
  locale,
  question,
}: {
  locale: Locale;
  question: FeedQuestion;
}) {
  const t = questionMessages[locale];
  return (
    <article className="feed-card feed-question" data-question={question.slug}>
      <header className="feed-card-head">
        <span className="feed-kind" data-kind="question">
          {feedMessages[locale].question}
        </span>
        <span className="feed-meta">
          {question.category ?? t.sections[question.section]}
        </span>
      </header>
      <h2 className="feed-question-title" dir="auto">
        <Link href={`/${locale}/questions/${question.slug}`}>
          {question.title}
        </Link>
      </h2>
      {question.text && (
        <p className="feed-question-text" dir="auto">
          {question.text}
        </p>
      )}
      <p className="feed-question-answers">
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path d="M4 5h16v11H10l-5 4v-4H4z" />
        </svg>
        {question.answers ? t.answers(question.answers) : t.noAnswers}
      </p>
    </article>
  );
}
