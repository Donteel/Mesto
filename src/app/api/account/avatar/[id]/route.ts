import { z } from "zod";
import { accountSession } from "@/features/account/server";

export const dynamic = "force-dynamic";
const headers = {
  "Cache-Control": "private, no-store",
  Vary: "Cookie",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
};
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success)
    return new Response(null, { status: 404, headers });
  try {
    const { client, user } = await accountSession();
    if (!user) return new Response(null, { status: 404, headers });
    // Storage RLS grants access only to the owner or the current customer's chat peer.
    const image = await client.storage
      .from("account-avatars")
      .download(`${id}.webp`);
    if (image.error || !image.data)
      return new Response(null, { status: 404, headers });
    return new Response(await image.data.arrayBuffer(), {
      headers: {
        ...headers,
        "Content-Type": "image/webp",
        "Content-Length": String(image.data.size),
      },
    });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
