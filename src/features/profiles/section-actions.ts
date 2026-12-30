"use server";

import { revalidatePath } from "next/cache";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/features/auth/session";
import { cleanupProfileAssets } from "@/features/uploads/storage.server";
import { cleanupWorkAssets } from "@/features/works/storage.server";
import { cleanupProductAssets } from "@/features/products/storage.server";
import { draftSchema, type DraftState, type ProfileField } from "./schema";
import { actForOwner } from "./editor-access";

export async function saveProfileSection(
  locale: Locale,
  _previous: DraftState,
  form: FormData,
): Promise<DraftState> {
  const section = form.get("section");
  if (
    !isLocale(locale) ||
    typeof section !== "string" ||
    !["appearance", "contacts", "hours", "catalog"].includes(section)
  )
    return { status: "error", error: "invalid" };
  const session = await requireUser(locale);
  try {
    const editor = await actForOwner(
      session.client,
      session.user,
      form.get("editOwner"),
      locale,
    );
    if (!editor) return { status: "error", error: "invalid" };
    const { client, ownerId } = editor;
    const current = await client
      .from("profiles")
      .select(
        "id,revision,slug,display_name,description,description_extra,category_code,extra_category_codes,by_appointment,phone,whatsapp,theme_color,working_hours,service_country,service_city_codes,service_region_codes",
      )
      .eq("owner_id", ownerId)
      .maybeSingle();
    if (current.error || !current.data)
      return { status: "error", error: "unavailable" };
    const p = current.data;
    // Validate the chosen section against saved server values, never against
    // unsaved (possibly invalid) fields from other panels in the browser.
    const values = {
      revision: form.get("revision"),
      slug: p.slug,
      displayName: p.display_name,
      description: p.description,
      descriptionExtra: p.description_extra,
      categoryCode: p.category_code ?? "",
      extraCategories: p.extra_category_codes,
      byAppointment: p.by_appointment,
      phone: p.phone ?? "",
      whatsapp: p.whatsapp ?? "",
      themeColor: p.theme_color,
      workingHours: p.working_hours,
      serviceCountry: p.service_country,
      serviceCities: p.service_city_codes,
      serviceRegions: p.service_region_codes,
    };
    const input: Record<string, unknown> = { ...values };
    if (section === "appearance") {
      for (const key of ["slug", "displayName", "description", "themeColor"])
        input[key] = form.get(key);
      // Older callers (the owner's page) do not send the second language.
      if (form.has("descriptionExtra"))
        input.descriptionExtra = form.get("descriptionExtra");
    } else if (section === "contacts") {
      input.phone = form.get("phone");
      input.whatsapp = form.get("whatsapp");
      input.serviceCountry = form.get("serviceCountry") === "true";
      input.serviceCities = form.getAll("serviceCities");
      input.serviceRegions = form.getAll("serviceRegions");
    } else if (section === "catalog") {
      input.categoryCode = form.get("categoryCode");
      if (form.has("extraCategories"))
        input.extraCategories = form.get("extraCategories");
    } else {
      if (form.has("byAppointment"))
        input.byAppointment = form.get("byAppointment") === "true";
      const raw = form.get("workingHours");
      try {
        if (typeof raw !== "string" || raw.length > 1000)
          throw new Error("Invalid hours");
        input.workingHours = JSON.parse(raw);
      } catch {
        return {
          status: "error",
          error: "invalid",
          fields: { workingHours: true },
        };
      }
    }
    const parsed = draftSchema.safeParse(input);
    if (!parsed.success) {
      const fields: DraftState["fields"] = {};
      for (const issue of parsed.error.issues)
        fields[issue.path[0] as ProfileField] = true;
      return { status: "error", error: "invalid", fields };
    }
    const v = parsed.data;
    // A visible page keeps a phone or WhatsApp: the chat needs an account.
    // Older pages that never had one can still save their service area.
    if (
      section === "contacts" &&
      !v.phone &&
      !v.whatsapp &&
      (p.phone || p.whatsapp)
    ) {
      const publication = await client
        .from("profile_publications")
        .select("published_slug")
        .eq("profile_id", p.id)
        .maybeSingle();
      if (publication.data?.published_slug)
        return {
          status: "error",
          error: "invalid",
          fields: { phone: true, whatsapp: true },
        };
    }
    const changes =
      section === "appearance"
        ? {
            slug: v.slug,
            display_name: v.displayName,
            description: v.description,
            description_extra: v.descriptionExtra,
            theme_color: v.themeColor,
          }
        : section === "contacts"
          ? {
              phone: v.phone,
              whatsapp: v.whatsapp,
              service_country: v.serviceCountry,
              service_city_codes: v.serviceCities,
              service_region_codes: v.serviceRegions,
            }
          : section === "hours"
            ? {
                working_hours: v.workingHours,
                by_appointment: v.byAppointment,
              }
            : {
                category_code: v.categoryCode || null,
                extra_category_codes: v.extraCategories,
              };
    const saved = await client.rpc("save_profile_section", {
      expected_revision: v.revision,
      section,
      changes,
    });
    if (saved.error) {
      const fields: DraftState["fields"] = {};
      if (section === "appearance") {
        if (saved.error.code === "23505") fields.slug = true;
        // A visible page cannot lose its name or description.
        if (saved.error.code === "23514") {
          if ([...v.displayName].length < 2) fields.displayName = true;
          if (!v.description) fields.description = true;
        }
      }
      // A visible page needs an active main category.
      if (section === "catalog" && saved.error.code === "23514")
        fields.categoryCode = true;
      return {
        status: "error",
        error: ["40001", "PT409"].includes(saved.error.code)
          ? "conflict"
          : saved.error.code === "23505"
            ? "slugTaken"
            : ["23514", "23502", "23503", "22023"].includes(saved.error.code)
              ? "invalid"
              : "unavailable",
        ...(Object.keys(fields).length ? { fields } : {}),
      };
    }
    if (saved.data === null) return { status: "error", error: "unavailable" };
    // Cleanup is best effort after the transaction: cleanup failure must never
    // turn a committed section Save into a misleading failure response.
    const cleanup =
      section === "appearance"
        ? [cleanupProfileAssets(p.id)]
        : section === "catalog"
          ? [cleanupWorkAssets(p.id), cleanupProductAssets(p.id)]
          : [];
    const cleaned = await Promise.allSettled(cleanup);
    if (cleaned.some((r) => r.status === "rejected"))
      console.error("Profile section asset cleanup deferred");
    for (const language of ["ru", "he"]) {
      revalidatePath(`/${language}`);
      revalidatePath(`/${language}/dashboard`);
      revalidatePath(`/${language}/dashboard/profile`);
      revalidatePath(`/${language}/p/${v.slug}`);
      if (editor.acting)
        revalidatePath(`/${language}/admin/profiles/${p.id}/edit`);
    }
    revalidatePath("/sitemap.xml");
    return {
      status: "saved",
      revision: saved.data,
      saved: {
        fields: {
          slug: v.slug,
          displayName: v.displayName,
          description: v.description,
          descriptionExtra: v.descriptionExtra,
          categoryCode: v.categoryCode,
          extraCategories: v.extraCategories.join(","),
          byAppointment: v.byAppointment ? "true" : "",
          phone: v.phone ?? "",
          whatsapp: v.whatsapp ?? "",
          themeColor: v.themeColor,
        },
        hours: v.workingHours,
        area: {
          serviceCountry: v.serviceCountry,
          serviceCities: v.serviceCities,
          serviceRegions: v.serviceRegions,
        },
      },
    };
  } catch {
    return { status: "error", error: "unavailable" };
  }
}
