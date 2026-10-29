import { chatJson, chatUser } from "@/features/messages/server";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const { client, user } = await chatUser();
    if (!user) return chatJson({ error: "unauthorized" }, 401);
    const result = await client.rpc("chat_unread_count");
    return result.error
      ? chatJson({ error: "unavailable" }, 503)
      : chatJson({ count: result.data });
  } catch {
    return chatJson({ error: "unavailable" }, 503);
  }
}
