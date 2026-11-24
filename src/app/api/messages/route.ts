import { z } from "zod";
import { startMessageSchema } from "@/features/messages/schema";
import {
  chatUser,
  chatJson,
  chatBody,
  validChatOrigin,
  chatFailure,
} from "@/features/messages/server";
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
    const peers = new Map(
      identities.data?.map((item) => [item.thread_id, item]),
    );
    return chatJson({
      threads: items.map((item) => ({
        ...item,
        label: peers.get(item.id)?.label ?? item.label,
        avatar_url: peers.get(item.id)?.avatar_url ?? null,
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
    return result.error
      ? chatFailure(result.error.code)
      : chatJson({ id: result.data });
  } catch {
    return chatJson({ error: "unavailable" }, 503);
  }
}
