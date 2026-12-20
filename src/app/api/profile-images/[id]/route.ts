import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { hasStaffPermission } from "@/features/admin/access";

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
    const client = await createClient();
    const {
      data: { user },
      error,
    } = await client.auth.getUser();
    if (error && (!error.status || error.status >= 500))
      return new Response(null, { status: 503, headers });
    if (!user) return new Response(null, { status: 404, headers });
    const profile = await client
      .from("profiles")
      .select("avatar_asset_id,cover_asset_id")
      .eq("owner_id", user.id)
      .maybeSingle();
    if (profile.error) return new Response(null, { status: 503, headers });
    const own =
      !!profile.data &&
      [profile.data.avatar_asset_id, profile.data.cover_asset_id].includes(id);
    // Administrators editing another specialist see that draft image too.
    if (!own) {
      if (!(await hasStaffPermission(client, user.id, "profiles.view")))
        return new Response(null, { status: 404, headers });
      const used = await client
        .from("profiles")
        .select("id")
        .or(`avatar_asset_id.eq.${id},cover_asset_id.eq.${id}`)
        .limit(1)
        .maybeSingle();
      if (used.error) return new Response(null, { status: 503, headers });
      if (!used.data) return new Response(null, { status: 404, headers });
    }
    // Storage RLS verifies ownership independently. Never use the service key.
    const image = await client.storage
      .from("profile-images")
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
