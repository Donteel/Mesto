import "server-only";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getServerEnv } from "@/lib/env";

export const reply = (data: Record<string, unknown>, status = 200) =>
  NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export const fail = (error: string, status: number) => reply({ error }, status);

export function sameOrigin(request: Request) {
  return (
    request.headers.get("origin") ===
    new URL(getServerEnv().NEXT_PUBLIC_SITE_URL).origin
  );
}

/** The signed-in caller, or a ready error response. */
export async function signedIn() {
  const client = await createClient();
  const {
    data: { user },
    error,
  } = await client.auth.getUser();
  if (error?.status && error.status >= 500)
    return { response: fail("unavailable", 503) } as const;
  if (!user) return { response: fail("signIn", 401) } as const;
  return { client, user } as const;
}

/** Maps database error codes of the feed functions to app error names. */
export function feedError(code: string | undefined) {
  switch (code) {
    case "54000":
      return fail("busy", 429);
    case "22P02":
      return fail("links", 422);
    case "23505":
      return fail("duplicate", 409);
    case "22023":
      return fail("invalid", 422);
    case "42501":
      return fail("visible", 403);
    case "P0002":
      return fail("notFound", 404);
    default:
      return fail("unavailable", 503);
  }
}
