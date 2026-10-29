"use server";

import { revalidatePath } from "next/cache";
import { isLocale, type Locale } from "@/i18n/config";
import { requireUser } from "@/features/auth/session";
import { draftSchema, type DraftState, type ProfileField } from "./schema";

export async function saveDraft(
  locale: Locale,
  _previous: DraftState,
  form: FormData,
): Promise<DraftState> {
  if (!isLocale(locale)) return { status: "error", error: "invalid" };
  const { client, user } = await requireUser(locale);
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
  try {
    const current = await client
      .from("profiles")
      .select("id,revision,slug,first_published_at")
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
    const [cityValid, categoryValid] = await Promise.all([
      referenceExists("cities", input.cityCode),
      referenceExists("categories", input.categoryCode),
    ]);
    if (!cityValid || !categoryValid)
      return {
        status: "error",
        error: "invalid",
        fields: { cityCode: !cityValid, categoryCode: !categoryValid },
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
      slug: input.slug,
      display_name: input.displayName,
      description: input.description,
      category_code: input.categoryCode || null,
      city_code: input.cityCode || null,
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
      };
    if (!saved.data) return { status: "error", error: "conflict" };
    revalidatePath(`/${locale}/dashboard`);
    revalidatePath(`/${locale}/dashboard/profile`);
    return { status: "saved", revision: saved.data.revision };
  } catch {
    return { status: "error", error: "unavailable" };
  }
}
