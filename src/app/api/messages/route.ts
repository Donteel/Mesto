import { z } from "zod";
import { startMessageSchema } from "@/features/messages/schema";
import {
  chatUser,
  chatJson,
  chatBody,
  validChatOrigin,
  chatFailure,
} from "@/features/messages/server";
import { teamCardSchema, type TeamCard } from "@/features/messages/team";
import { readAccountIdentity, readOwnPageName } from "@/features/account/data";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const { client, user } = await chatUser();
    if (!user) return chatJson({ error: "unauthorized" }, 401);
    const page = z.coerce
      .number()
      .int()
      .min(1)
      .max(1000)
      .safeParse(new URL(request.url).searchParams.get("page") ?? 1);
    if (!page.success) return chatJson({ error: "invalid" }, 400);
    const list = await client.rpc("list_chat_threads", {
      page_number: page.data,
    });
    if (list.error) return chatFailure(list.error.code);
    const items = list.data.slice(0, 20);
    const identities = items.length
      ? await client.rpc("chat_peer_identities", {
          target_threads: items.map((item) => item.id),
        })
      : { data: [], error: null };
    if (identities.error) return chatFailure(identities.error.code);
    const teamRows = items.length
      ? await client
          .from("chat_threads")
          .select("id,team,customer_id,professional_id")
          .in(
            "id",
            items.map((item) => item.id),
          )
      : { data: [], error: null };
    if (teamRows.error) return chatJson({ error: "unavailable" }, 503);
    const team = new Set(
      teamRows.data.filter((row) => row.team).map((row) => row.id),
    );
    // A master has a single team conversation; its latest card is shown in
    // the list in the reader's language, not the language it was stored in.
    const teamCards = new Map<string, TeamCard | null>();
    for (const id of team) {
      const last = await client
        .from("chat_messages")
        .select("card")
        .eq("thread_id", id)
        .order("id", { ascending: false })
        .limit(1)
        .maybeSingle();
      teamCards.set(
        id,
        last.error
          ? null
          : (teamCardSchema.safeParse(last.data?.card).data ?? null),
      );
    }
    // The other side deleted their account: the history stays, sending is closed.
    const gone = new Set(
      teamRows.data
        .filter(
          (row) =>
            (row.customer_id === user.id
              ? row.professional_id
              : row.customer_id) == null,
        )
        .map((row) => row.id),
    );
    const peers = new Map(
      identities.data?.map((item) => [item.thread_id, item]),
    );
    return chatJson({
      threads: items.map((item) => ({
        ...item,
        label: peers.get(item.id)?.label ?? item.label,
        avatar_url: peers.get(item.id)?.avatar_url ?? null,
        team: team.has(item.id),
        team_card: teamCards.get(item.id) ?? null,
        peer_deleted: gone.has(item.id),
      })),
      hasMore: list.data.length > 20,
    });
  } catch {
    return chatJson({ error: "unavailable" }, 503);
  }
}
export async function POST(request: Request) {
  try {
    if (!validChatOrigin(request)) return chatJson({ error: "forbidden" }, 403);
    const { client, user } = await chatUser();
    if (!user) return chatJson({ error: "unauthorized" }, 401);
    const data = startMessageSchema.safeParse(
      await chatBody(request).catch(() => null),
    );
    if (!data.success) return chatJson({ error: "invalid" }, 400);
    const result = await client.rpc("start_chat", {
      profile_slug: data.data.profile,
      customer_name: data.data.name,
      message_body: data.data.text,
      request_nonce: data.data.nonce,
      ...(data.data.productId ? { target_product: data.data.productId } : {}),
    });
    if (result.error) return chatFailure(result.error.code);
    // The name typed for the master becomes the account name, so the next
    // chat does not ask again. Masters keep the name of their own page.
    try {
      await rememberChatName(client, user.id, data.data.name);
    } catch {
      // The chat is already started; the name stays on this conversation.
    }
    return chatJson({ id: result.data });
  } catch {
    return chatJson({ error: "unavailable" }, 503);
  }
}

async function rememberChatName(
  client: Awaited<ReturnType<typeof chatUser>>["client"],
  userId: string,
  name: string,
) {
  if (await readOwnPageName(client, userId)) return;
  const identity = await readAccountIdentity(client, userId);
  if (identity.displayName === name) return;
  await client.rpc("save_account_identity", {
    expected_revision: identity.revision,
    new_display_name: name,
  });
}
