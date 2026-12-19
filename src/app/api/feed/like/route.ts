import { postIdSchema } from "@/features/feed/schema";
import {
  fail,
  feedError,
  reply,
  sameOrigin,
  signedIn,
} from "@/features/feed/request.server";

export const runtime = "nodejs";

// Turns the caller's "like" on a post on or off.
export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail("forbidden", 403);
  const session = await signedIn();
  if ("response" in session) return session.response;
  let payload: unknown = null;
  try {
    payload = JSON.parse((await request.text()).slice(0, 500));
  } catch {
    return fail("invalid", 422);
  }
  const parsed = postIdSchema.safeParse(payload);
  if (!parsed.success) return fail("invalid", 422);
  const result = await session.client.rpc("toggle_feed_like", {
    target_post: parsed.data.id,
  });
  if (result.error) return feedError(result.error.code);
  return reply({ liked: result.data });
}
