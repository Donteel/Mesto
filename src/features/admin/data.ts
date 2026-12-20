import "server-only";
import type { z } from "zod";
import type { requireStaff } from "./access";
import { isStaffRole, type StaffRole } from "./roles";
import {
  adminFilters,
  ADMIN_PAGE_SIZE,
  userStatuses,
  type UserStatus,
} from "./schema";

type AdminClient = Awaited<ReturnType<typeof requireStaff>>["client"];

export type AdminUserRow = {
  user_id: string;
  email: string;
  account_name: string;
  registered_at: string;
  last_sign_in_at: string | null;
  profile_id: string | null;
  slug: string | null;
  profile_name: string | null;
  status: Exclude<UserStatus, "all" | "staff">;
  profile_updated_at: string | null;
  /** Signing in is switched off for this account. */
  banned?: boolean;
  /** Staff role in the site management, if any. */
  role?: StaffRole | null;
};

/**
 * One page of accounts with their pages, plus the count for every status tab.
 * Two calls in parallel: the list already carries its own total, so nothing
 * is read twice.
 */
export async function readUsers(
  client: AdminClient,
  filters: z.infer<typeof adminFilters>,
) {
  const [list, counts] = await Promise.all([
    client.rpc("admin_search_users", {
      search_text: filters.q,
      list_status: filters.status,
      page_limit: ADMIN_PAGE_SIZE,
      page_offset: (filters.page - 1) * ADMIN_PAGE_SIZE,
    }),
    client.rpc("admin_user_counts", { search_text: filters.q }),
  ]);
  if (list.error || counts.error) throw new Error("Unable to read users");
  const totals = Object.fromEntries(userStatuses.map((s) => [s, 0])) as Record<
    UserStatus,
    number
  >;
  for (const row of counts.data ?? []) {
    if (row.status in totals) totals[row.status as UserStatus] = row.total;
    // «Команда» overlaps the other tabs, so it is not part of «Все».
    if (row.status !== "staff") totals.all += row.total;
  }
  // total_count rides along on every row; the list component ignores it.
  const rows = (list.data ?? []) as AdminUserRow[];
  if (rows.length) {
    const targets = rows.map((row) => row.user_id);
    const [banned, roles] = await Promise.all([
      client.rpc("admin_banned_users", { target_users: targets }),
      client.rpc("admin_staff_roles", { target_users: targets }),
    ]);
    if (banned.error || roles.error) throw new Error("Unable to read users");
    const ids = new Set(banned.data ?? []);
    const roleOf = new Map(
      (roles.data ?? []).map((item) => [item.user_id, item.role]),
    );
    for (const row of rows) {
      row.banned = ids.has(row.user_id);
      const role = roleOf.get(row.user_id);
      row.role = isStaffRole(role) ? role : null;
    }
  }
  // Past the last page the list is empty, so take the total from the tabs.
  const count = list.data?.[0]?.total_count ?? totals[filters.status];
  return { rows, count, totals };
}
