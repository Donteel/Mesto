import {
  collectAccountFiles,
  removeAccountFiles,
} from "@/features/account/deletion.server";
import {
  accountReply,
  accountSession,
  validAccountOrigin,
} from "@/features/account/server";
import { imageStorageClient } from "@/features/uploads/storage.server";

export async function POST(request: Request) {
  try {
    if (!validAccountOrigin(request))
      return accountReply({ error: "forbidden" }, 403);
    const { client, user } = await accountSession();
    if (!user) return accountReply({ error: "unauthorized" }, 401);
    if (!request.headers.get("content-type")?.startsWith("application/json"))
      return accountReply({ error: "invalid" }, 400);
    let body: unknown;
    try {
      const text = await request.text();
      if (text.length > 256) return accountReply({ error: "invalid" }, 413);
      body = JSON.parse(text);
    } catch {
      return accountReply({ error: "invalid" }, 400);
    }
    // The page asks the person to type a confirmation word before sending this.
    if ((body as { confirm?: unknown } | null)?.confirm !== true)
      return accountReply({ error: "invalid" }, 400);
    const service = imageStorageClient();
    const role = await service
      .from("account_roles")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();
    if (role.error) return accountReply({ error: "unavailable" }, 503);
    // Site administrators cannot remove themselves by accident.
    if (role.data) return accountReply({ error: "admin" }, 403);
    const files = await collectAccountFiles(service, user.id);
    // Chats stay for the other person, marked as a deleted account.
    const prepared = await service.rpc("prepare_account_deletion", {
      target: user.id,
    });
    if (prepared.error) return accountReply({ error: "unavailable" }, 503);
    // Profile, publications, works, products and personal data cascade from auth.users.
    const removed = await service.auth.admin.deleteUser(user.id);
    if (removed.error) return accountReply({ error: "unavailable" }, 503);
    await removeAccountFiles(service, files);
    try {
      await client.auth.signOut({ scope: "local" });
    } catch {
      // The account no longer exists, so any leftover cookie is already useless.
    }
    return accountReply({ deleted: true });
  } catch {
    return accountReply({ error: "unavailable" }, 503);
  }
}
