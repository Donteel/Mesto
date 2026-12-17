import "server-only";
import type { requireAdmin } from "@/features/admin/access";

type Client = Awaited<ReturnType<typeof requireAdmin>>["client"];

export async function readLinks(
  client: Client,
  bounds: { period_start?: string; period_end?: string },
) {
  const result = await client.rpc("admin_referral_links", bounds);
  if (result.error) throw new Error("Unable to read referral links");
  return result.data ?? [];
}

export async function readLinkDetail(client: Client, linkId: string) {
  const [links, accounts, activity] = await Promise.all([
    client.rpc("admin_referral_links", {}),
    client.rpc("admin_referral_accounts", { target_link: linkId }),
    client.rpc("admin_referral_activity", {
      target_link: linkId,
      max_rows: 200,
    }),
  ]);
  if (links.error || accounts.error || activity.error)
    throw new Error("Unable to read referral link");
  const link = (links.data ?? []).find((row) => row.link_id === linkId);
  return link
    ? { link, accounts: accounts.data ?? [], activity: activity.data ?? [] }
    : null;
}
