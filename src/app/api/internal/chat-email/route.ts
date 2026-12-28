import { timingSafeEqual } from "node:crypto";
import { runChatEmails } from "@/features/messages/email.server";
import { runQuestionEmails } from "@/features/questions/question-email.server";
import { runReviewEmails } from "@/features/reviews/email.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export async function POST(request: Request) {
  const secret = process.env.CHAT_EMAIL_CRON_SECRET;
  if (!secret || secret.length < 32) return json({ error: "unavailable" }, 503);
  const received = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (
    received.length !== expected.length ||
    !timingSafeEqual(received, expected)
  )
    return json({ error: "unauthorized" }, 401);
  // Emails to question askers and about reviews share this poll and the email
  // settings; a failure there must not hold back chat emails, or the reverse.
  const [chat, questions, reviews] = await Promise.allSettled([
    runChatEmails(),
    runQuestionEmails(),
    runReviewEmails(),
  ]);
  if (questions.status === "rejected")
    console.error("Question email worker unavailable");
  else if (questions.value.failed)
    console.error("Question email delivery requires retry", {
      count: questions.value.failed,
    });
  if (reviews.status === "rejected")
    console.error("Review email worker unavailable");
  else if (reviews.value.failed)
    console.error("Review email delivery requires retry", {
      count: reviews.value.failed,
    });
  if (chat.status === "rejected") {
    console.error("Chat email worker unavailable");
    return json({ error: "unavailable" }, 503);
  }
  if (chat.value.failed)
    console.error("Chat email delivery requires retry", {
      count: chat.value.failed,
    });
  return json({
    ...chat.value,
    questions: questions.status === "fulfilled" ? questions.value : null,
    reviews: reviews.status === "fulfilled" ? reviews.value : null,
  });
}
