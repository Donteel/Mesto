import { actForOwner, requestedOwner } from "@/features/profiles/editor-access";
import {
  createPostSchema,
  postIdSchema,
  updatePostSchema,
} from "@/features/feed/schema";
import {
  fail,
  feedError,
  reply,
  sameOrigin,
  signedIn,
} from "@/features/feed/request.server";

export const runtime = "nodejs";

async function editor(request: Request) {
  if (!sameOrigin(request))
    return { response: fail("forbidden", 403) } as const;
  const session = await signedIn();
  if ("response" in session) return session;
  const acting = await actForOwner(
    session.client,
    session.user,
    requestedOwner(request),
  );
  if (!acting) return { response: fail("forbidden", 403) } as const;
  return acting;
}
async function body(request: Request) {
  try {
    const text = await request.text();
    if (text.length > 16_000) return null;
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

// Publishes a post on the caller's page (or, for an administrator, on the
// page they act for). Returns the post's short code.
export async function POST(request: Request) {
  const session = await editor(request);
  if ("response" in session) return session.response;
  const parsed = createPostSchema.safeParse(await body(request));
  if (!parsed.success) return fail("invalid", 422);
  const post = parsed.data;
  const result = await session.client.rpc("create_feed_post", {
    post_kind: post.kind,
    post_lang: post.lang,
    post_body: post.body,
    media_ids: post.media,
    until_date: post.until as string,
    price_agorot: post.price as number,
    request_nonce: post.nonce,
  });
  if (result.error) return feedError(result.error.code);
  return reply({ code: result.data });
}

export async function PATCH(request: Request) {
  const session = await editor(request);
  if ("response" in session) return session.response;
  const parsed = updatePostSchema.safeParse(await body(request));
  if (!parsed.success) return fail("invalid", 422);
  const result = await session.client.rpc("update_feed_post", {
    target_post: parsed.data.id,
    post_body: parsed.data.body,
    until_date: parsed.data.until as string,
    price_agorot: parsed.data.price as number,
  });
  if (result.error) return feedError(result.error.code);
  return reply({ ok: true });
}

export async function DELETE(request: Request) {
  const session = await editor(request);
  if ("response" in session) return session.response;
  const parsed = postIdSchema.safeParse(await body(request));
  if (!parsed.success) return fail("invalid", 422);
  const result = await session.client.rpc("delete_feed_post", {
    target_post: parsed.data.id,
  });
  if (result.error) return feedError(result.error.code);
  return reply({ ok: true });
}
