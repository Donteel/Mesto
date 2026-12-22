import { hasStaffPermission } from "@/features/admin/access";
import {
  cleanBannerImages,
  MAX_BANNER_IMAGE_BYTES,
  processBannerImage,
  storeBannerImage,
} from "@/features/banners/image.server";
import {
  fail,
  reply,
  sameOrigin,
  signedIn,
} from "@/features/feed/request.server";
import { readImageForm, UploadError } from "@/features/uploads/images";

export const runtime = "nodejs";
export const maxDuration = 60;
// Converting an animation is heavy: one at a time per server.
let processing = false;

/** Turns an administrator's picture or GIF into a banner picture. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail("forbidden", 403);
  let active = false;
  try {
    const session = await signedIn();
    if ("response" in session) return session.response;
    if (!(await hasStaffPermission(session.client, session.user.id, "banners")))
      return fail("forbidden", 403);
    if (processing) return fail("busy", 429);
    processing = active = true;
    const form = await readImageForm(request, MAX_BANNER_IMAGE_BYTES);
    const file = form.get("file");
    if (!(file instanceof File)) return fail("invalidFile", 400);
    const image = await processBannerImage(
      Buffer.from(await file.arrayBuffer()),
    );
    const name = await storeBannerImage(image);
    await cleanBannerImages();
    return reply({ name });
  } catch (error) {
    if (error instanceof UploadError) return fail(error.code, error.status);
    console.warn("Banner picture upload failed");
    return fail("unavailable", 503);
  } finally {
    if (active) processing = false;
  }
}
