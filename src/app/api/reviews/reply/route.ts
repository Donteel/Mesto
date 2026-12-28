import { fail, reply, signedIn } from "@/features/feed/request.server";
import { readBody, reviewError } from "@/features/reviews/request.server";
import { replySchema, reviewIdSchema } from "@/features/reviews/schema";

export const runtime = "nodejs";

/** The master's one official answer; the database checks whose page it is. */
export async function POST(request: Request) {
  const body = await readBody(request);
  if ("response" in body) return body.response;
  const session = await signedIn();
  if ("response" in session) return session.response;
  const parsed = replySchema.safeParse(body.payload);
  if (!parsed.success) return fail("invalid", 422);
  const result = await session.client.rpc("save_review_reply", {
    target_review: parsed.data.id,
    reply_body: parsed.data.body,
  });
  if (result.error) return reviewError(result.error.code);
  return reply({ review: result.data });
}

export async function DELETE(request: Request) {
  const body = await readBody(request);
  if ("response" in body) return body.response;
  const session = await signedIn();
  if ("response" in session) return session.response;
  const parsed = reviewIdSchema.safeParse(body.payload);
  if (!parsed.success) return fail("invalid", 422);
  const result = await session.client.rpc("delete_review_reply", {
    target_review: parsed.data.id,
  });
  if (result.error) return reviewError(result.error.code);
  return reply({ ok: true });
}
