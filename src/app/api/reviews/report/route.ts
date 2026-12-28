import { fail, reply, signedIn } from "@/features/feed/request.server";
import { readBody, reviewError } from "@/features/reviews/request.server";
import { reportReviewSchema } from "@/features/reviews/schema";

export const runtime = "nodejs";

/** A complaint never hides a review: the staff decides. */
export async function POST(request: Request) {
  const body = await readBody(request);
  if ("response" in body) return body.response;
  const session = await signedIn();
  if ("response" in session) return session.response;
  const parsed = reportReviewSchema.safeParse(body.payload);
  if (!parsed.success) return fail("invalid", 422);
  const result = await session.client.rpc("report_review", {
    target_review: parsed.data.id,
    report_reason: parsed.data.reason,
    report_note: parsed.data.note,
  });
  if (result.error) return reviewError(result.error.code);
  return reply({ ok: true });
}
