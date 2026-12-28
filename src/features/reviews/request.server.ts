import "server-only";
import { fail, sameOrigin } from "@/features/feed/request.server";

/** Maps database error codes of the review functions to app error names. */
export function reviewError(code: string | undefined) {
  switch (code) {
    case "28000":
      return fail("signIn", 401);
    case "54000":
      return fail("busy", 429);
    case "22P02":
      return fail("links", 422);
    case "22023":
      return fail("invalid", 422);
    case "42501":
      return fail("forbidden", 403);
    case "55000":
      return fail("removed", 409);
    case "P0002":
      return fail("notFound", 404);
    default:
      return fail("unavailable", 503);
  }
}

/** The JSON body of a request from the site itself, or an error response. */
export async function readBody(request: Request) {
  if (!sameOrigin(request))
    return { response: fail("forbidden", 403) } as const;
  try {
    const text = await request.text();
    if (text.length <= 16_000)
      return { payload: JSON.parse(text) as unknown } as const;
  } catch {
    /* Not JSON: answered below. */
  }
  return { response: fail("invalid", 422) } as const;
}
