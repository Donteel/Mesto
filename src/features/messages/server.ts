import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getServerEnv } from "@/lib/env";
import type { Locale } from "@/i18n/config";
import type { Database } from "@/types/database";
import type { SupabaseClient } from "@supabase/supabase-js";
import { paletteForColor } from "@/features/appearance/palettes";
import { chatBackground, type ChatThread } from "./schema";

export const chatJson = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
export async function chatUser() {
  const client = await createClient();
  const {
    data: { user },
    error,
  } = await client.auth.getUser();
  if (error && (!error.status || error.status >= 500))
    throw new Error("Chat authentication unavailable");
  return { client, user };
}
export async function requireChatUser(locale: Locale, path: string) {
  const result = await chatUser();
  if (!result.user)
    redirect(`/${locale}/login?next=${encodeURIComponent(path)}`);
  return { ...result, user: result.user };
}
export function validChatOrigin(request: Request) {
  return (
    request.headers.get("origin") ===
    new URL(getServerEnv().NEXT_PUBLIC_SITE_URL).origin
  );
}
export async function chatBody(request: Request) {
  if (
    !request.headers
      .get("content-type")
      ?.toLowerCase()
      .startsWith("application/json") ||
    !request.body
  )
    throw new Error("Invalid body");
  const reader = request.body.getReader();
  let size = 0;
  const chunks: Uint8Array[] = [];
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 12_000) {
        await reader.cancel();
        throw new Error("Body too large");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
}
export async function readThread(
  client: SupabaseClient<Database>,
  id: string,
  userId: string,
): Promise<ChatThread | null> {
  const { data, error } = await client
    .from("chat_threads")
    .select(
      "id,customer_id,professional_id,customer_name,professional_name,profile_slug,customer_blocked,professional_blocked,customer_read_id,professional_read_id,customer_background,professional_background,team",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("Chat unavailable");
  if (!data) return null;
  const professional = data.professional_id === userId;
  const identities = await client.rpc("chat_peer_identities", {
    target_threads: [id],
  });
  if (identities.error) throw new Error("Chat identity unavailable");
  // The conversation wears the colors of the master's page. A hidden page or
  // a failed read simply keeps the site's own colors.
  const page = await client
    .from("published_profiles")
    .select("theme_color")
    .eq("slug", data.profile_slug)
    .maybeSingle();
  return {
    id: data.id,
    label:
      identities.data?.[0]?.label ??
      (professional ? data.customer_name : data.professional_name),
    profileSlug: data.profile_slug,
    isProfessional: professional,
    avatarUrl: identities.data?.[0]?.avatar_url ?? null,
    background: chatBackground(
      professional ? data.professional_background : data.customer_background,
    ),
    palette: page.data?.theme_color
      ? paletteForColor(page.data.theme_color).id
      : null,
    blockedByMe: professional
      ? data.professional_blocked
      : data.customer_blocked,
    otherReadId: professional
      ? data.customer_read_id
      : data.professional_read_id,
    blockedByOther: professional
      ? data.customer_blocked
      : data.professional_blocked,
    team: data.team,
    peerDeleted:
      (professional ? data.customer_id : data.professional_id) == null,
  };
}
export function chatFailure(code: string) {
  return code === "P0001"
    ? chatJson({ error: "rate" }, 429)
    : code === "P0002"
      ? chatJson({ error: "missing" }, 404)
      : code === "42501"
        ? chatJson({ error: "blocked" }, 403)
        : ["23514", "23505", "22P02"].includes(code)
          ? chatJson({ error: "invalid" }, 400)
          : chatJson({ error: "unavailable" }, 503);
}
