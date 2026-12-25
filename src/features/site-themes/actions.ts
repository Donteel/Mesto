"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { requireStaff } from "@/features/admin/access";
import { forgetRunningTheme } from "./data";
import { findTheme } from "./registry";
import {
  readThemeForm,
  type ThemeError,
  type ThemeFormState,
} from "./settings";

function refresh() {
  forgetRunningTheme();
  // The look lives in the layout, so every page is read again.
  revalidatePath("/", "layout");
}

export async function saveSiteTheme(
  locale: Locale,
  id: string,
  previous: ThemeFormState,
  form: FormData,
): Promise<ThemeFormState> {
  const fail = (error: ThemeError) => ({ error, count: previous.count + 1 });
  const theme = findTheme(id);
  if (!isLocale(locale) || !theme) return fail("invalid");
  const { client } = await requireStaff(locale, "themes");
  const parsed = readThemeForm(form);
  if (!parsed.row) return fail(parsed.error);
  try {
    const result = await client
      .from("site_themes")
      .upsert({ theme: theme.id, ...parsed.row });
    if (result.error) return fail("unavailable");
  } catch {
    return fail("unavailable");
  }
  refresh();
  redirect(`/${locale}/admin/themes?saved=1`);
}

/** Switches a theme on or off by hand; its dates and settings stay. */
export async function setSiteTheme(locale: Locale, id: string, on: boolean) {
  const theme = findTheme(id);
  if (!isLocale(locale) || !theme) return false;
  const { client } = await requireStaff(locale, "themes");
  const result = await client
    .from("site_themes")
    .upsert({ theme: theme.id, mode: on === true ? "on" : "off" });
  if (result.error) return false;
  refresh();
  return true;
}
