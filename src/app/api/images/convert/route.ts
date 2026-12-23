import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getServerEnv } from "@/lib/env";
import { readImageForm, UploadError } from "@/features/uploads/images";
import { MAX_WORK_PHOTO_BYTES } from "@/features/works/photo-limits";
import { processWorkPhoto } from "@/features/works/photos";

export const runtime = "nodejs";
export const maxDuration = 60;
// Photo processing is heavy: one at a time per server.
let processing = false;
const headers = { "Cache-Control": "private, no-store" };
const reply = (error: string, status: number) =>
  NextResponse.json({ error }, { status, headers });

// Returns a photo the browser cannot open (HEIC) as WebP, so that it can be
// cropped. Nothing is stored.
export async function POST(request: Request) {
  let active = false;
  try {
    if (
      request.headers.get("origin") !==
      new URL(getServerEnv().NEXT_PUBLIC_SITE_URL).origin
    )
      return reply("forbidden", 403);
    const session = await createClient();
    const {
      data: { user },
      error,
    } = await session.auth.getUser();
    if (error?.status && error.status >= 500) return reply("unavailable", 503);
    if (!user) return reply("unauthorized", 401);
    if (processing) return reply("busy", 429);
    processing = active = true;
    const form = await readImageForm(request, MAX_WORK_PHOTO_BYTES);
    const file = form.get("file");
    if ([...form.keys()].length !== 1 || !(file instanceof File))
      return reply("invalidFile", 400);
    const photo = await processWorkPhoto(Buffer.from(await file.arrayBuffer()));
    return new Response(new Uint8Array(photo.bytes), {
      headers: { ...headers, "Content-Type": "image/webp" },
    });
  } catch (error) {
    if (error instanceof UploadError) return reply(error.code, error.status);
    return reply("unavailable", 503);
  } finally {
    if (active) processing = false;
  }
}
