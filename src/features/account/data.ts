import "server-only";
import type { createClient } from "@/lib/supabase/server";
import type { AccountIdentity } from "./schema";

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
