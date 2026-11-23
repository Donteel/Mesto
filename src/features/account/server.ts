import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getServerEnv } from "@/lib/env";
import { imageStorageClient } from "@/features/uploads/storage.server";

export function accountReply(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
export function accountFailure(code?: string) {
  return code === "PT409" || code === "40001"
    ? accountReply({ error: "conflict" }, 409)
    : code === "23514"
      ? accountReply({ error: "invalid" }, 400)
      : accountReply({ error: "unavailable" }, 503);
}
export function validAccountOrigin(request: Request) {
  return (
    request.headers.get("origin") ===
    new URL(getServerEnv().NEXT_PUBLIC_SITE_URL).origin
  );
}
export async function accountSession() {
  const client = await createClient();
  const {
    data: { user },
    error,
  } = await client.auth.getUser();
  if (error && (!error.status || error.status >= 500))
    throw new Error("Account authentication unavailable");
  return { client, user: !error && user && !user.is_anonymous ? user : null };
}

export async function discardAccountAvatar(
  assetId: string | null,
  ownerId: string,
) {
  if (!assetId) return;
  try {
    const service = imageStorageClient();
    // FK protection prevents removal of any avatar still attached by a concurrent save.
    const removed = await service
      .from("account_avatar_assets")
      .delete()
      .eq("id", assetId)
      .eq("owner_id", ownerId)
      .select("id");
    if (removed.error || !removed.data?.length) return;
    const result = await service.storage
      .from("account-avatars")
      .remove([`${assetId}.webp`]);
    if (result.error) console.warn("Unused account avatar cleanup failed");
  } catch {
    console.warn("Unused account avatar cleanup failed");
  }
}
