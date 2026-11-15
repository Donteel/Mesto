"use server";

import { revalidatePath } from "next/cache";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/features/auth/session";
import { cleanupProfileAssets } from "@/features/uploads/storage.server";
import { cleanupWorkAssets } from "@/features/works/storage.server";
import { cleanupProductAssets } from "@/features/products/storage.server";
import { publicationSchema, type PublicationState } from "./publication-schema";

export async function changePublication(
  locale: Locale,
  _previous: PublicationState,
  form: FormData,
): Promise<PublicationState> {
  if (!isLocale(locale)) return { status: "error", error: "invalid" };
  const { client, user } = await requireUser(locale);
  const parsed = publicationSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { status: "error", error: "invalid" };
  try {
    const own = await client
      .from("profiles")
      .select("id,slug,first_published_at")
      .eq("owner_id", user.id)
      .maybeSingle();
    if (own.error) return { status: "error", error: "unavailable" };
    if (!own.data) return { status: "error", error: "saveFirst" };
    const publishing = parsed.data.intent === "publish";
    const result = publishing
      ? await client.rpc("publish_profile", {
          expected_revision: parsed.data.revision,
        })
      : await client.rpc("unpublish_profile");
    if (result.error) {
      const code = result.error.code;
      return {
        status: "error",
        error:
          code === "40001"
            ? "conflict"
            : code === "23514"
              ? "incomplete"
              : code === "42501"
                ? "blocked"
                : "unavailable",
      };
    }
    const publication = await client
      .from("profile_publications")
      .select("published_slug,published_revision")
      .eq("profile_id", own.data.id)
      .single();
    if (publication.error) return { status: "error", error: "unavailable" };
    await cleanupProfileAssets(own.data.id);
    await cleanupWorkAssets(own.data.id);
    await cleanupProductAssets(own.data.id);
    for (const language of ["ru", "he"]) {
      revalidatePath(`/${language}`);
      revalidatePath(`/${language}/dashboard`);
      revalidatePath(`/${language}/dashboard/profile`);
      revalidatePath(`/${language}/p/${own.data.slug}`);
    }
    revalidatePath("/sitemap.xml");
    return {
      status: publishing ? "published" : "unpublished",
      publishedSlug: publication.data.published_slug,
      publishedRevision: publication.data.published_revision,
      slugLocked: publishing || Boolean(own.data.first_published_at),
    };
  } catch {
    return { status: "error", error: "unavailable" };
  }
}
