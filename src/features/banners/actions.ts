"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { isLocale, type Locale } from "@/i18n/config";
import { requireStaff } from "@/features/admin/access";
import { siteOrigin } from "@/lib/site";
import { forgetBanners } from "./data";
import { cleanBannerImages } from "./image.server";
import {
  readBannerForm,
  type BannerError,
  type BannerFormState,
} from "./schema";

function refresh() {
  forgetBanners();
  // The cards live in the layout, so every page is read again.
  revalidatePath("/", "layout");
}

/** Creates a banner (then returns to the list) or changes an existing one. */
export async function saveBanner(
  locale: Locale,
  previous: BannerFormState,
  form: FormData,
): Promise<BannerFormState> {
  const count = previous.count + 1;
  const fail = (error: BannerError): BannerFormState => ({
    status: "error",
    error,
    count,
  });
  if (!isLocale(locale)) return fail("invalid");
  const { client } = await requireStaff(locale, "banners");
  const parsed = readBannerForm(form, siteOrigin());
  if (!parsed.row) return fail(parsed.error);
  try {
    const table = client.from("site_banners");
    const result = await (
      parsed.id
        ? table.update(parsed.row).eq("id", parsed.id)
        : table.insert(parsed.row)
    )
      .select("id")
      .maybeSingle();
    if (result.error) return fail("unavailable");
    if (!result.data) return fail("missing");
  } catch {
    return fail("unavailable");
  }
  refresh();
  await cleanBannerImages();
  if (!parsed.id) redirect(`/${locale}/admin/banners`);
  return { status: "saved", count };
}

export async function setBannerActive(
  locale: Locale,
  active: boolean,
  form: FormData,
) {
  const id = z.uuid().safeParse(form.get("id"));
  if (!isLocale(locale) || !id.success) return false;
  const { client } = await requireStaff(locale, "banners");
  const result = await client
    .from("site_banners")
    .update({ active: active === true })
    .eq("id", id.data)
    .select("id")
    .maybeSingle();
  if (result.error || !result.data) return false;
  refresh();
  return true;
}

export async function deleteBanner(locale: Locale, form: FormData) {
  const id = z.uuid().safeParse(form.get("id"));
  if (!isLocale(locale) || !id.success) return false;
  const { client } = await requireStaff(locale, "banners");
  const result = await client.from("site_banners").delete().eq("id", id.data);
  if (result.error) return false;
  refresh();
  await cleanBannerImages();
  return true;
}
