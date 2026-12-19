import { z } from "zod";
import { chatActionSchema } from "@/features/messages/schema";
import { productAttachmentSchema } from "@/features/products/schema";
import { teamCardSchema } from "@/features/messages/team";
import {
  chatUser,
  chatJson,
  chatBody,
  validChatOrigin,
  chatFailure,
  readThread,
} from "@/features/messages/server";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };
export async function GET(request: Request, { params }: Context) {
  try {
    const { id } = await params;
    if (!z.uuid().safeParse(id).success)
      return chatJson({ error: "missing" }, 404);
    const { client, user } = await chatUser();
    if (!user) return chatJson({ error: "unauthorized" }, 401);
    const thread = await readThread(client, id, user.id);
    if (!thread) return chatJson({ error: "missing" }, 404);
    const query = new URL(request.url).searchParams;
    const before = query.get("before"),
      after = query.get("after");
    const cursor = z.coerce
      .number()
      .int()
      .positive()
      .max(Number.MAX_SAFE_INTEGER)
      .safeParse(before ?? after ?? 1);
    if (!cursor.success || (before && after))
      return chatJson({ error: "invalid" }, 400);
    let select = client
      .from("chat_messages")
      .select("id,body,sender_id,created_at,product,card")
      .eq("thread_id", id)
      .order("id", { ascending: !!after })
      .limit(41);
    if (before) select = select.lt("id", cursor.data);
    if (after) select = select.gt("id", cursor.data);
    const rows = await select;
    if (rows.error) return chatJson({ error: "unavailable" }, 503);
    const messages = rows.data
      .slice(0, 40)
      .map((m) => ({
        id: m.id,
        text: m.body,
        mine: m.sender_id === user.id,
        createdAt: m.created_at,
        product: productAttachmentSchema.safeParse(m.product).data ?? null,
        card: thread.team
          ? (teamCardSchema.safeParse(m.card).data ?? null)
          : null,
      }))
      .sort((a, b) => a.id - b.id);
    // Legacy snapshots lack descriptions. A fallback reads only published data
    // and never changes the historical name, price or stored message.
    const legacyIds = [
      ...new Set(
        messages
          .filter((m) => m.product && m.product.description === undefined)
          .map((m) => m.product!.id),
      ),
    ];
    if (legacyIds.length) {
      const current = await client
        .from("published_products")
        .select("id,description")
        .eq("profile_slug", thread.profileSlug)
        .in("id", legacyIds);
      if (!current.error) {
        const descriptions = new Map(
          current.data.map((p) => [p.id, p.description]),
        );
        for (const message of messages) {
          if (message.product && message.product.description === undefined)
            message.product.description = descriptions.get(message.product.id);
        }
      }
    }
    return chatJson({
      thread,
      messages,
      hasOlder: !after && rows.data.length > 40,
    });
  } catch {
    return chatJson({ error: "unavailable" }, 503);
  }
}
export async function POST(request: Request, { params }: Context) {
  try {
    if (!validChatOrigin(request)) return chatJson({ error: "forbidden" }, 403);
    const { id } = await params;
    if (!z.uuid().safeParse(id).success)
      return chatJson({ error: "missing" }, 404);
    const { client, user } = await chatUser();
    if (!user) return chatJson({ error: "unauthorized" }, 401);
    const data = chatActionSchema.safeParse(
      await chatBody(request).catch(() => null),
    );
    if (!data.success) return chatJson({ error: "invalid" }, 400);
    const action = data.data;
    const result =
      action.intent === "send"
        ? await client.rpc("send_chat_message", {
            target_thread: id,
            message_body: action.text,
            request_nonce: action.nonce,
            ...(action.productId ? { target_product: action.productId } : {}),
          })
        : action.intent === "read"
          ? await client.rpc("mark_chat_read", {
              target_thread: id,
              message_id: action.messageId,
            })
          : action.intent === "block"
            ? await client.rpc("set_chat_blocked", {
                target_thread: id,
                blocked: action.blocked,
              })
            : await client.rpc("set_chat_background", {
                target_thread: id,
                background: action.background,
              });
    return result.error
      ? chatFailure(result.error.code)
      : chatJson({
          ok: true,
          ...(action.intent === "send" ? { id: result.data } : {}),
        });
  } catch {
    return chatJson({ error: "unavailable" }, 503);
  }
}
