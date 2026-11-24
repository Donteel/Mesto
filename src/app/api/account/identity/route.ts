import { readAccountIdentity } from "@/features/account/data";
import { identityMutationSchema } from "@/features/account/schema";
import {
  accountReply,
  accountFailure,
  validAccountOrigin,
  accountSession,
  discardAccountAvatar,
} from "@/features/account/server";

export async function POST(request: Request) {
  try {
    if (!validAccountOrigin(request))
      return accountReply({ error: "forbidden" }, 403);
    const { client, user } = await accountSession();
    if (!user) return accountReply({ error: "unauthorized" }, 401);
    if (
      !request.headers.get("content-type")?.startsWith("application/json") ||
      !request.body
    )
      return accountReply({ error: "invalid" }, 400);
    // Stream limit also covers requests without Content-Length.
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 2048) {
          await reader.cancel();
          return accountReply({ error: "invalid" }, 413);
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    let body: unknown;
    try {
      body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      return accountReply({ error: "invalid" }, 400);
    }
    const parsed = identityMutationSchema.safeParse(body);
    if (!parsed.success) return accountReply({ error: "invalid" }, 400);
    const before = await readAccountIdentity(client, user.id);
    const saved = await client.rpc("save_account_identity", {
      expected_revision: parsed.data.revision,
      ...(parsed.data.displayName !== undefined
        ? { new_display_name: parsed.data.displayName }
        : {}),
      ...(parsed.data.removeAvatar
        ? // target_avatar defaults to null in SQL, which clears the avatar.
          { change_avatar: true }
        : {}),
    });
    if (saved.error) return accountFailure(saved.error.code);
    if (parsed.data.removeAvatar)
      await discardAccountAvatar(
        before.avatarUrl?.split("/").at(-1) ?? null,
        user.id,
      );
    return accountReply({
      displayName: parsed.data.displayName ?? before.displayName,
      avatarUrl: parsed.data.removeAvatar ? null : before.avatarUrl,
      revision: saved.data,
    });
  } catch {
    return accountFailure();
  }
}
