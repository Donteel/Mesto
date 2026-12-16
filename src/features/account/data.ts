import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { publicClient } from "@/lib/supabase/public";
import { providerName, type AccountIdentity } from "./schema";
export { providerName };

export async function readAccountIdentity(
  client: Awaited<ReturnType<typeof createClient>>,
  userId: string,
): Promise<AccountIdentity> {
  const { data, error } = await client
    .from("account_identities")
    .select("display_name,avatar_asset_id,revision")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error("Account identity unavailable");
  return {
    displayName: data?.display_name ?? "",
    avatarUrl: data?.avatar_asset_id
      ? `/api/account/avatar/${data.avatar_asset_id}`
      : null,
    revision: data?.revision ?? 0,
  };
}

/** Name on the account's own visible master page, or "" when there is none. */
export async function readOwnPageName(
  client: Awaited<ReturnType<typeof createClient>>,
  userId: string,
): Promise<string> {
  const { data } = await client
    .from("profiles")
    .select("profile_publications(published_slug,moderation_blocked)")
    .eq("owner_id", userId)
    .maybeSingle();
  const publication = data?.profile_publications as
    | { published_slug: string | null; moderation_blocked: boolean }
    | { published_slug: string | null; moderation_blocked: boolean }[]
    | null
    | undefined;
  const row = Array.isArray(publication) ? publication[0] : publication;
  if (!row?.published_slug || row.moderation_blocked) return "";
  const page = await publicClient()
    .from("published_profiles")
    .select("display_name")
    .eq("slug", row.published_slug)
    .maybeSingle();
  return page.data?.display_name?.trim() ?? "";
}

/**
 * Fill an empty account name from the sign-in provider (Google), so chats
 * show it without asking. An existing name is never replaced.
 */
export async function adoptProviderName(
  client: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  metadata: unknown,
) {
  const name = providerName(metadata);
  if (name.length < 2) return;
  const identity = await readAccountIdentity(client, userId);
  if (identity.displayName) return;
  await client.rpc("save_account_identity", {
    expected_revision: identity.revision,
    new_display_name: name,
  });
}
