"use server";

import { revalidatePath } from "next/cache";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/features/auth/session";
import { draftSchema, type DraftState, type ProfileField } from "./schema";
import { draftSlug, setupStepSchema } from "./onboarding";

export async function saveDraft(
  locale: Locale,
  _previous: DraftState,
  form: FormData,
): Promise<DraftState> {
  if (!isLocale(locale)) return { status: "error", error: "invalid" };
  const { client, user } = await requireUser(locale);
  const step = form.has("onboardingStep")
    ? setupStepSchema.safeParse(form.get("onboardingStep"))
    : null;
  if (step && !step.success) return { status: "error", error: "invalid" };
  let workingHours: unknown = null;
  try {
    const raw = form.get("workingHours");
    if (raw !== null) {
      if (typeof raw !== "string" || raw.length > 1000)
        throw new Error("Invalid hours");
      workingHours = JSON.parse(raw);
    }
  } catch {
    return {
      status: "error",
      error: "invalid",
      fields: { workingHours: true },
    };
  }
  const parsed = draftSchema.safeParse({
    ...Object.fromEntries(form),
    slug: draftSlug(form.get("slug")),
    serviceCountry:
      form.get("serviceCountry") === "true"
        ? true
        : form.get("serviceCountry") === "false" || !form.has("serviceCountry")
          ? false
          : form.get("serviceCountry"),
    serviceCities: form.getAll("serviceCities"),
    serviceRegions: form.getAll("serviceRegions"),
    workingHours,
  });
  if (!parsed.success) {
    const fields: DraftState["fields"] = {};
    for (const issue of parsed.error.issues)
      fields[issue.path[0] as ProfileField] = true;
    return { status: "error", error: "invalid", fields };
  }
  const input = parsed.data;
  if (step && [...input.displayName].length < 2)
    return { status: "error", error: "invalid", fields: { displayName: true } };
  try {
    const current = await client
      .from("profiles")
      .select("id,revision,slug,first_published_at,category_code")
      .eq("owner_id", user.id)
      .maybeSingle();
    if (current.error) return { status: "error", error: "unavailable" };
    if ((current.data?.revision ?? 0) !== input.revision)
      return { status: "error", error: "conflict" };
    if (current.data?.first_published_at && current.data.slug !== input.slug)
      return { status: "error", error: "invalid", fields: { slug: true } };
    const referenceExists = async (
      table: "cities" | "categories",
      code: string,
    ) => {
      if (!code) return true;
      const result = await client
        .from(table)
        .select("code")
        .eq("code", code)
        .eq("active", true)
        .maybeSingle();
      if (result.error) throw new Error("Reference lookup failed");
      return Boolean(result.data);
    };
    const categoryValid =
      input.categoryCode === current.data?.category_code ||
      (await referenceExists("categories", input.categoryCode));
    if (!categoryValid)
      return {
        status: "error",
        error: "invalid",
        fields: { categoryCode: true },
      };
    // Validate every selected locality server-side; DB triggers independently
    // enforce these references for direct API writes as well.
    if (input.serviceCities.length) {
      const wanted = new Set(input.serviceCities);
      for (let offset = 0; offset < input.serviceCities.length; offset += 80) {
        const checked = await client
          .from("cities")
          .select("code")
          .in("code", input.serviceCities.slice(offset, offset + 80))
          .eq("active", true);
        if (checked.error) throw new Error("Service area lookup failed");
        for (const row of checked.data) wanted.delete(row.code);
      }
      if (wanted.size)
        return {
          status: "error",
          error: "invalid",
          fields: { serviceCities: true },
        };
    }
    const values = {
      ...(step?.success ? { onboarding_step: step.data } : {}),
      slug: input.slug,
      display_name: input.displayName,
      description: input.description,
      category_code: input.categoryCode || null,
      phone: input.phone,
      whatsapp: input.whatsapp,
      theme_color: input.themeColor,
      service_country: input.serviceCountry,
      service_city_codes: input.serviceCities,
      service_region_codes: input.serviceRegions,
      working_hours: input.workingHours,
    };
    const saved = current.data
      ? await client
          .from("profiles")
          .update(values)
          .eq("id", current.data.id)
          .eq("owner_id", user.id)
          .eq("revision", input.revision)
          .select("revision")
          .maybeSingle()
      : await client
          .from("profiles")
          .insert({ ...values, owner_id: user.id })
          .select("revision")
          .single();
    if (saved.error)
      return {
        status: "error",
        error: saved.error.code === "23505" ? "slugTaken" : "unavailable",
        fields: saved.error.code === "23505" ? { slug: true } : undefined,
      };
    if (!saved.data) return { status: "error", error: "conflict" };
    revalidatePath(`/${locale}/dashboard`);
    revalidatePath(`/${locale}/dashboard/profile`);
    return {
      status: "saved",
      revision: saved.data.revision,
      saved: {
        fields: {
          slug: input.slug,
          displayName: input.displayName,
          description: input.description,
          categoryCode: input.categoryCode,
          phone: input.phone ?? "",
          whatsapp: input.whatsapp ?? "",
          themeColor: input.themeColor,
        },
        hours: input.workingHours,
        area: {
          serviceCountry: input.serviceCountry,
          serviceCities: input.serviceCities,
          serviceRegions: input.serviceRegions,
        },
      },
    };
  } catch {
    return { status: "error", error: "unavailable" };
  }
}
