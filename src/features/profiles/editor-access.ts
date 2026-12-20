import "server-only";
import type { User } from "@supabase/supabase-js";
import { z } from "zod";
import type { Locale } from "@/i18n/config";
import { createClient } from "@/lib/supabase/server";
import { hasStaffPermission } from "@/features/admin/access";

type Client = Awaited<ReturnType<typeof createClient>>;

// The database honours this header only for a verified administrator
// (private.editor_owner), so the app check below is a second, independent gate.
export const EDIT_OWNER_HEADER = "x-mesto-edit-owner";

/**
 * Resolve whose profile the editor request changes. Without a requested owner
 * (or with the caller's own id) the caller edits their own profile. Another
 * owner is allowed only for administrators and returns a client whose database
 * calls act for that owner. Returns null when the caller may not act for them.
 */
export async function actForOwner(
  client: Client,
  user: User,
  requested: unknown,
  locale?: Locale,
): Promise<{ client: Client; ownerId: string; acting: boolean } | null> {
  if (requested === null || requested === undefined || requested === "")
    return { client, ownerId: user.id, acting: false };
  const owner = z.uuid().safeParse(requested);
  if (!owner.success) return null;
  if (owner.data === user.id)
    return { client, ownerId: user.id, acting: false };
  if (!(await hasStaffPermission(client, user.id, "profiles.edit")))
    return null;
  return {
    client: await createClient(locale, { [EDIT_OWNER_HEADER]: owner.data }),
    ownerId: owner.data,
    acting: true,
  };
}

/** The owner requested by an editor API call (`?owner=<uuid>`). */
export function requestedOwner(request: Request) {
  return new URL(request.url).searchParams.get("owner");
}
