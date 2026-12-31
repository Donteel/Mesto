import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  parseCollections,
  type PhotoCollections,
} from "@/features/photos/schema";
import type { ProductItem } from "@/features/products/schema";
import {
  descriptionFields,
  storedDescriptions,
} from "@/features/profiles/description-language";
import { privateProfileImagePath } from "@/features/profiles/image-path";
import { profileMessages } from "@/features/profiles/messages";
import { needsProfileSetup } from "@/features/profiles/onboarding";
import { publicationGaps } from "@/features/profiles/publication-schema";
import { draftSchema, type Draft } from "@/features/profiles/schema";
import { workingHoursSchema } from "@/features/hours/schema";
import { MAX_WORKS, type WorkItem } from "@/features/works/schema";
import type { Locale } from "@/i18n/config";
import type { Json } from "@/types/database";
import { ApiError } from "./api";
import { useApp, useSite } from "./app-state";
import { DataError } from "./data";
import type { Client } from "./site";
import { strings } from "./strings";
import { toast } from "./toast";

/** Everything the owner keeps, shown to visitors or not yet. */
export type OwnPage = {
  draft: Draft;
  works: WorkItem[];
  products: ProductItem[];
  photos: PhotoCollections;
  /** The chosen category is still offered. */
  categoryActive: boolean;
  /** Setup was not finished: the steps go on where they stopped. */
  setup: boolean;
};

async function readOwnPage(
  client: Client,
  ownerId: string,
): Promise<OwnPage | null> {
  const profile = await client
    .from("profiles")
    .select(
      "id,slug,display_name,description,description_extra,category_code,extra_category_codes,by_appointment,phone,whatsapp,theme_color,revision,avatar_asset_id,cover_asset_id,working_hours,service_country,service_city_codes,service_region_codes,onboarding_step,categories(active)",
    )
    .eq("owner_id", ownerId)
    .maybeSingle();
  if (profile.error) throw new DataError(profile.error.code);
  const p = profile.data;
  if (!p) return null;
  const [publication, works, products, photos] = await Promise.all([
    client
      .from("profile_publications")
      .select("published_slug,published_revision,moderation_blocked")
      .eq("profile_id", p.id)
      .maybeSingle(),
    client
      .from("profile_works")
      .select(
        "asset_id,caption,work_assets(kind,width,height,duration_seconds)",
      )
      .eq("profile_id", p.id)
      .order("position")
      .order("asset_id")
      .limit(MAX_WORKS),
    client
      .from("profile_products")
      .select("id,asset_id,name,description,price_agorot,position")
      .eq("profile_id", p.id)
      .order("position")
      .order("id"),
    client.rpc("own_photos"),
  ]);
  const error = publication.error ?? works.error ?? products.error;
  if (error) throw new DataError(error.code);
  const draft: Draft = {
    slug: p.slug,
    onboardingStep: p.onboarding_step,
    workingHours: workingHoursSchema.catch(null).parse(p.working_hours),
    serviceCountry: p.service_country,
    serviceCities: p.service_city_codes,
    serviceRegions: p.service_region_codes as Draft["serviceRegions"],
    displayName: p.display_name,
    description: p.description,
    descriptionExtra: p.description_extra,
    categoryCode: p.category_code ?? "",
    extraCategories: p.extra_category_codes,
    byAppointment: p.by_appointment,
    phone: p.phone ?? "",
    whatsapp: p.whatsapp ?? "",
    themeColor: p.theme_color,
    revision: p.revision,
    avatarUrl: p.avatar_asset_id
      ? privateProfileImagePath(p.avatar_asset_id)
      : null,
    coverUrl: p.cover_asset_id
      ? privateProfileImagePath(p.cover_asset_id)
      : null,
    publishedSlug: publication.data?.published_slug ?? null,
    publishedRevision: publication.data?.published_revision ?? null,
    moderationBlocked: publication.data?.moderation_blocked ?? false,
  };
  return {
    draft,
    works: (works.data ?? []).map((row) => ({
      assetId: row.asset_id,
      caption: row.caption,
      kind: row.work_assets?.kind === "video" ? "video" : "image",
      width: row.work_assets?.width ?? 1,
      height: row.work_assets?.height ?? 1,
      duration: row.work_assets?.duration_seconds ?? null,
    })),
    products: products.data ?? [],
    photos: parseCollections(photos.data),
    categoryActive: Boolean(p.categories?.active),
    setup: !publication.data?.published_slug && needsProfileSetup(draft),
  };
}

export function useOwnPage() {
  const { client } = useSite();
  const { session } = useApp();
  const id = session?.user.id;
  return useQuery({
    queryKey: ["own", id],
    enabled: Boolean(id),
    queryFn: () => readOwnPage(client, id!),
  });
}

/** What still keeps the page from being shown. */
export const gapsOf = ({ draft, categoryActive }: OwnPage) =>
  publicationGaps({
    display_name: draft.displayName,
    description: draft.description,
    category_code: draft.categoryCode,
    categoryActive,
    service_country: draft.serviceCountry,
    service_city_codes: draft.serviceCities,
    service_region_codes: draft.serviceRegions,
    phone: draft.phone,
    whatsapp: draft.whatsapp,
  });

export type Section = "appearance" | "contacts" | "hours" | "catalog";
type Problem = {
  error: "invalid" | "conflict" | "slugTaken" | "unavailable";
  fields: Set<string>;
};
/** Thrown by a save; `fields` are the ones to mark. */
export class SaveError extends Error {
  constructor(readonly problem: Problem) {
    super(`Not saved: ${problem.error}`);
  }
}
const refuse = (error: Problem["error"], ...fields: string[]) => {
  throw new SaveError({ error, fields: new Set(fields) });
};

/** The same checks and the same database call as the site's own editor. */
export async function saveSection(
  client: Client,
  saved: Draft,
  section: Section,
  edit: Partial<Draft>,
): Promise<number> {
  const parsed = draftSchema.safeParse({ ...saved, ...edit });
  if (!parsed.success)
    return refuse(
      "invalid",
      ...parsed.error.issues.map((issue) => String(issue.path[0])),
    );
  const v = parsed.data;
  // A page that people see keeps a way to be reached.
  if (
    section === "contacts" &&
    saved.publishedSlug &&
    !v.phone &&
    !v.whatsapp &&
    (saved.phone || saved.whatsapp)
  )
    return refuse("invalid", "phone", "whatsapp");
  const changes = {
    appearance: {
      slug: v.slug,
      display_name: v.displayName,
      description: v.description,
      description_extra: v.descriptionExtra,
      theme_color: v.themeColor,
    },
    contacts: {
      phone: v.phone,
      whatsapp: v.whatsapp,
      service_country: v.serviceCountry,
      service_city_codes: v.serviceCities,
      service_region_codes: v.serviceRegions,
    },
    hours: { working_hours: v.workingHours, by_appointment: v.byAppointment },
    catalog: {
      category_code: v.categoryCode || null,
      extra_category_codes: v.extraCategories,
    },
  }[section];
  const result = await client.rpc("save_profile_section", {
    expected_revision: v.revision,
    section,
    changes: changes as Json,
  });
  const code = result.error?.code;
  if (!code && typeof result.data === "number") return result.data;
  if (code === "40001" || code === "PT409") return refuse("conflict");
  if (code === "23505") return refuse("slugTaken", "slug");
  if (code === "23514")
    return refuse(
      "invalid",
      ...(section === "appearance"
        ? [
            [...v.displayName].length < 2 && "displayName",
            !v.description && "description",
          ].filter((field) => typeof field === "string")
        : section === "catalog"
          ? ["categoryCode"]
          : []),
    );
  if (code && ["23502", "23503", "22023"].includes(code))
    return refuse("invalid");
  return refuse("unavailable");
}

/**
 * Photos and services are saved by the site into the owner's copy of the page.
 * Saving their section passes them on to the page that visitors see.
 */
export async function showSaved(
  client: Client,
  saved: Draft,
  section: Section,
  revision: number,
) {
  if (!saved.publishedSlug) return revision;
  return saveSection(client, { ...saved, revision }, section, {});
}

export { descriptionFields, storedDescriptions };

/** Reads again everything that shows the person's own page. */
export function useOwnRefresh() {
  const queries = useQueryClient();
  return () =>
    Promise.all(
      ["own", "account", "master", "catalog"].map((key) =>
        queries.invalidateQueries({ queryKey: [key] }),
      ),
    );
}

/** The refusal in words. */
export function problemText(reason: unknown, locale: Locale) {
  const t = profileMessages[locale];
  const code =
    reason instanceof SaveError
      ? reason.problem.error
      : reason instanceof ApiError
        ? reason.code
        : "unavailable";
  if (code === "conflict") return conflictText[locale];
  const known = t[code as "unavailable"];
  return typeof known === "string" ? known : t.unavailable;
}
/** The site speaks of browser tabs here; the app reads the page again. */
const conflictText: Record<Locale, string> = {
  ru: "Страница изменилась в другом месте. Проверьте данные и сохраните ещё раз.",
  he: "הדף השתנה במקום אחר. בדקו את הפרטים ושמרו שוב.",
};

/**
 * Saves one part of the page and goes back. After a refusal the form stays as
 * typed; the page is read again, so a second try starts from what is there.
 */
export function useSectionSave(saved: Draft, section: Section) {
  const router = useRouter();
  const { client } = useSite();
  const { locale } = useApp();
  const refresh = useOwnRefresh();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [fields, setFields] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    // After the guard of unsaved text has seen that there is none.
    if (done) router.back();
  }, [done, router]);
  async function save(edit: Partial<Draft>) {
    setBusy(true);
    setFields(new Set());
    try {
      await saveSection(client, saved, section, edit);
      await refresh();
      toast(strings[locale].saved);
      setDone(true);
    } catch (reason) {
      if (reason instanceof SaveError) setFields(reason.problem.fields);
      toast(problemText(reason, locale), true);
      if (reason instanceof SaveError && reason.problem.error === "conflict")
        await refresh();
    }
    setBusy(false);
  }
  return { save, busy, done, fields };
}
