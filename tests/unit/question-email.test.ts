import { expect, it } from "vitest";
import {
  renderQuestionEmail,
  sendQuestionEmail,
  type QuestionEmailJob,
} from "@/features/questions/question-email";

const config = {
  apiKey: "re_test_key",
  from: "noreply@mesto.test",
  siteUrl: "https://mesto.test",
};
const job: QuestionEmailJob = {
  id: 7,
  kind: "answer_published",
  recipient_email: "asker@mesto.test",
  locale: "ru",
  slug: "kak-oplatit-mastera",
  title: "Как <оплатить> мастера?",
  has_answers: true,
};

it("tells the asker about a new answer with a link in the question's language", () => {
  const ru = renderQuestionEmail(job, config);
  expect(ru.to).toEqual(["asker@mesto.test"]);
  expect(ru.subject).toBe("На ваш вопрос ответили в Mesto");
  expect(ru.text).toContain(
    "https://mesto.test/ru/questions/kak-oplatit-mastera",
  );
  expect(ru.html).toContain("Как &lt;оплатить&gt; мастера?");
  expect(ru.html).not.toContain("<оплатить>");
  const he = renderQuestionEmail({ ...job, locale: "he" }, config);
  expect(he.html).toContain('dir="rtl"');
  expect(he.text).toContain("/he/questions/kak-oplatit-mastera");
});

it("tells the asker the question passed review, mentioning an answer only if there is one", () => {
  const published = { ...job, kind: "question_published" as const };
  const withAnswer = renderQuestionEmail(published, config);
  expect(withAnswer.subject).toBe("Ваш вопрос опубликован в Mesto");
  expect(withAnswer.text).toContain("прошёл проверку");
  expect(withAnswer.text).toContain("уже есть ответ");
  const without = renderQuestionEmail(
    { ...published, has_answers: false },
    config,
  );
  expect(without.text).not.toContain("уже есть ответ");
});

it("refuses a malformed target", () => {
  expect(() =>
    renderQuestionEmail({ ...job, slug: "../admin" }, config),
  ).toThrow();
  expect(() =>
    renderQuestionEmail({ ...job, recipient_email: "nope" }, config),
  ).toThrow();
});

it("sends through Resend with a per-email idempotency key and reports failures", async () => {
  let key: string | null = null;
  await sendQuestionEmail(job, config, (async (_url, init) => {
    key = new Headers(init?.headers).get("Idempotency-Key");
    return Response.json({ id: "accepted" });
  }) as typeof fetch);
  expect(key).toBe("question-email/7");
  await expect(
    sendQuestionEmail(job, config, (async () =>
      Response.json(
        { message: "asker@mesto.test" },
        { status: 422 },
      )) as typeof fetch),
  ).rejects.toThrow("Question email delivery failed");
});
