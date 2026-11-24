import "server-only";
import type { requireAdmin } from "../access";
import type { Locale } from "@/i18n/config";

type Client = Awaited<ReturnType<typeof requireAdmin>>["client"];
export async function readAdminCategories(client: Client, locale: Locale) {
  const rows = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error, count } = await client
      .from("categories")
      .select("code,name_ru,name_he,active,revision", { count: "exact" })
      .order(locale === "ru" ? "name_ru" : "name_he")
      .order("code")
      .range(offset, offset + 99);
    if (error || count === null)
      throw new Error("Unable to read category administration");
    rows.push(...(data ?? []));
    if (!data?.length || rows.length >= count) return rows;
  }
}
export async function readAdminCategory(client: Client, code: string) {
  const { data, error } = await client
    .from("categories")
    .select("code,name_ru,name_he,active,revision")
    .eq("code", code)
    .maybeSingle();
  if (error) throw new Error("Unable to read category");
  return data;
}
