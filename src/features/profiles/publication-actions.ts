"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { submitToIndexNow } from "@/features/seo/indexnow";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/features/auth/session";
import { cleanupProfileAssets } from "@/features/uploads/storage.server";
import { cleanupWorkAssets } from "@/features/works/storage.server";
import { cleanupProductAssets } from "@/features/products/storage.server";
import {
  publicationGaps,
  publicationSchema,
  type PublicationGap,
  type PublicationState,
} from "./publication-schema";
import { actForOwner } from "./editor-access";

export async function changePublication(
  locale: Locale,
  _previous: PublicationState,
  form: FormData,
): Promise<PublicationState> {
  if (!isLocale(locale)) return { status: "error", error: "invalid" };
  const session = await requireUser(locale);
  const parsed = publicationSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { status: "error", error: "invalid" };
  try {
    const editor = await actForOwner(
      session.client,
      session.user,
      form.get("editOwner"),
      locale,
    );
    if (!editor) return { status: "error", error: "invalid" };
    const { client, ownerId } = editor;
    const own = await client
      .from("profiles")
      .select("id,slug")
      .eq("owner_id", ownerId)
      .maybeSingle();
    if (own.error) return { status: "error", error: "unavailable" };
    if (!own.data) return { status: "error", error: "saveFirst" };
    const publishing = parsed.data.intent === "publish";
    if (publishing) {
      const contacts = await client
        .from("profiles")
        .select("phone,whatsapp")
        .eq("owner_id", ownerId)
        .maybeSingle();
      if (
        contacts.data &&
        !contacts.data.phone?.trim() &&
        !contacts.data.whatsapp?.trim()
      )
        return {
          status: "error",
          error: "incomplete",
          missing: (await missingForPublication(client, ownerId)) ?? [
            "contacts",
          ],
        };
    }
    const result = publishing
      ? await client.rpc("publish_profile", {
          expected_revision: parsed.data.revision,
        })
      : await client.rpc("unpublish_profile");
    if (result.error) {
      const code = result.error.code;
      if (code === "23514")
        return {
          status: "error",
          error: "incomplete",
          missing: await missingForPublication(client, ownerId),
        };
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
      if (editor.acting)
        revalidatePath(`/${language}/admin/profiles/${own.data.id}/edit`);
    }
    revalidatePath("/sitemap.xml");
    // Tell Bing and other IndexNow engines the page appeared or went away.
    const slug = publication.data.published_slug ?? own.data.slug;
    after(() => submitToIndexNow([`/ru/p/${slug}`, `/he/p/${slug}`]));
    return {
      status: publishing ? "published" : "unpublished",
      publishedSlug: publication.data.published_slug,
      publishedRevision: publication.data.published_revision,
    };
  } catch {
    return { status: "error", error: "unavailable" };
  }
}

// Explain a rejected publication with the saved fields that block it. When
// every text requirement passes, the database rejected the avatar or cover.
async function missingForPublication(
  client: Awaited<ReturnType<typeof requireUser>>["client"],
  ownerId: string,
): Promise<PublicationGap[] | undefined> {
  try {
    const profile = await client
      .from("profiles")
      .select(
        "display_name,description,category_code,service_country,service_city_codes,service_region_codes,phone,whatsapp",
      )
      .eq("owner_id", ownerId)
      .maybeSingle();
    if (profile.error || !profile.data) return undefined;
    let categoryActive = false;
    if (profile.data.category_code) {
      const category = await client
        .from("categories")
        .select("active")
        .eq("code", profile.data.category_code)
        .maybeSingle();
      if (category.error) return undefined;
      categoryActive = Boolean(category.data?.active);
    }
    const cities = profile.data.service_city_codes ?? [];
    const regions = profile.data.service_region_codes ?? [];
    const [activeCities, knownRegions] = await Promise.all([
      cities.length
        ? client
            .from("cities")
            .select("code")
            .eq("active", true)
            .in("code", cities)
        : Promise.resolve({ data: [], error: null }),
      regions.length
        ? client.from("service_regions").select("code").in("code", regions)
        : Promise.resolve({ data: [], error: null }),
    ]);
    if (activeCities.error || knownRegions.error) return undefined;
    const staleArea =
      (activeCities.data?.length ?? 0) < cities.length ||
      (knownRegions.data?.length ?? 0) < regions.length;
    const gaps = publicationGaps({
      ...profile.data,
      categoryActive,
      staleArea,
    });
    return gaps.length ? gaps : ["media"];
  } catch {
    return undefined;
  }
}
