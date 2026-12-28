import { createClient } from "@/lib/supabase/server";
import { fail, reply, signedIn } from "@/features/feed/request.server";
import { readBody, reviewError } from "@/features/reviews/request.server";
import { readReviewPage } from "@/features/reviews/data";
import {
  deleteReviewSchema,
  moreReviewsSchema,
  REVIEW_PAGE,
  reviewListSchema,
  saveReviewSchema,
} from "@/features/reviews/schema";

export const runtime = "nodejs";

/** Older reviews of one master, after the given one. */
export async function GET(request: Request) {
  const parsed = moreReviewsSchema.safeParse(
    Object.fromEntries(new URL(request.url).searchParams),
  );
  if (!parsed.success) return fail("invalid", 422);
  const client = await createClient();
  const result = await client.rpc("profile_review_list", {
    target_slug: parsed.data.slug,
    before_at: parsed.data.at,
    before_id: parsed.data.id,
    page_size: REVIEW_PAGE,
  });
  if (result.error) return reviewError(result.error.code);
  const reviews = reviewListSchema.safeParse(result.data);
  return reviews.success
    ? reply({ reviews: reviews.data })
    : fail("unavailable", 503);
}

/** Publishes the caller's review of a master, or changes the one they left. */
export async function POST(request: Request) {
  const body = await readBody(request);
  if ("response" in body) return body.response;
  const session = await signedIn();
  if ("response" in session) return session.response;
  const parsed = saveReviewSchema.safeParse(body.payload);
  if (!parsed.success) return fail("invalid", 422);
  const review = parsed.data;
  const result = await session.client.rpc("save_review", {
    target_slug: review.slug,
    stars: review.stars,
    review_body: review.body,
    served_on: review.date ?? undefined,
  });
  if (result.error) return reviewError(result.error.code);
  return reply({ page: await readReviewPage(session.client, review.slug) });
}

export async function DELETE(request: Request) {
  const body = await readBody(request);
  if ("response" in body) return body.response;
  const session = await signedIn();
  if ("response" in session) return session.response;
  const parsed = deleteReviewSchema.safeParse(body.payload);
  if (!parsed.success) return fail("invalid", 422);
  const result = await session.client.rpc("delete_review", {
    target_review: parsed.data.id,
  });
  if (result.error) return reviewError(result.error.code);
  return reply({
    page: await readReviewPage(session.client, parsed.data.slug),
  });
}
