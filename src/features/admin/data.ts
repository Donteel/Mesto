import "server-only";
import type { z } from "zod";
import type { requireAdmin } from "./access";
import { accountFilters, adminFilters, ADMIN_PAGE_SIZE } from "./schema";

export async function readModeration(
  client: Awaited<ReturnType<typeof requireAdmin>>["client"],
  filters: z.infer<typeof adminFilters>,
) {
  const args = { search_text: filters.q, list_status: filters.status };
  const result = await client
    .rpc("admin_search_profiles", args, { count: "exact" })
    .range(
      (filters.page - 1) * ADMIN_PAGE_SIZE,
      filters.page * ADMIN_PAGE_SIZE - 1,
    );
  if (result.error?.code === "PGRST103") {
    const total = await client.rpc("admin_search_profiles", args, {
      count: "exact",
      head: true,
    });
    if (total.error) throw new Error("Unable to read moderation list");
    return { rows: [], count: total.count ?? 0 };
  }
  if (result.error) throw new Error("Unable to read moderation list");
  return { rows: result.data ?? [], count: result.count ?? 0 };
}

export async function readAccounts(
  client: Awaited<ReturnType<typeof requireAdmin>>["client"],
  filters: z.infer<typeof accountFilters>,
) {
  const args = { search_text: filters.q, list_status: filters.status };
  const result = await client
    .rpc("admin_search_accounts", args, { count: "exact" })
    .range(
      (filters.page - 1) * ADMIN_PAGE_SIZE,
      filters.page * ADMIN_PAGE_SIZE - 1,
    );
  if (result.error?.code === "PGRST103") {
    const total = await client.rpc("admin_search_accounts", args, {
      count: "exact",
      head: true,
    });
    if (total.error) throw new Error("Unable to read accounts");
    return { rows: [], count: total.count ?? 0 };
  }
  if (result.error) throw new Error("Unable to read accounts");
  return { rows: result.data ?? [], count: result.count ?? 0 };
}
