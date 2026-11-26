import { ImageResponse } from "next/og";
import { PUBLISHED_MEDIA_CACHE } from "@/features/uploads/public-cache";
import { isLocale } from "@/i18n/config";
import { publicClient } from "@/lib/supabase/public";
import { readPublishedProfile } from "@/features/profiles/public-data";
import { profilePreview } from "@/features/seo/profile-preview";
import {
  profileCardElement,
  profileCardFonts,
  profileCardSize,
} from "@/features/seo/profile-card";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const errorHeaders = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};

async function storedImage(id: string | null) {
  if (!id) return null;
  // Storage RLS only serves images of the current published snapshot.
  const image = await publicClient()
    .storage.from("profile-images")
    .download(`${id}.webp`);
  if (image.error || !image.data) return null;
  return Buffer.from(await image.data.arrayBuffer());
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const requested = new URL(request.url).searchParams.get("locale");
  const locale = requested && isLocale(requested) ? requested : "ru";
  try {
    const profile = await readPublishedProfile(slug);
    if (!profile)
      return new Response(null, { status: 404, headers: errorHeaders });
    const [preview, cover, avatar, fonts] = await Promise.all([
      profilePreview(profile, locale),
      storedImage(profile.cover_asset_id),
      storedImage(profile.avatar_asset_id),
      profileCardFonts(),
    ]);
    return new ImageResponse(
      await profileCardElement({
        locale,
        name: profile.display_name,
        category: preview.category,
        area: preview.area,
        cover,
        avatar,
      }),
      {
        ...profileCardSize,
        fonts,
        headers: {
          // Same short lifetime as published media (see public-cache.ts);
          // links carry a content version, so edits get a new URL anyway.
          "Cache-Control": PUBLISHED_MEDIA_CACHE,
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
  } catch {
    return new Response(null, { status: 503, headers: errorHeaders });
  }
}
