"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { forgetPublicReferences } from "@/features/references/data";
import { requireAdmin } from "../access";
import { categorySchema, type CategoryState } from "./schema";

export async function saveCategory(
  locale: Locale,
  _previous: CategoryState,
  form: FormData,
): Promise<CategoryState> {
  if (!isLocale(locale)) return { error: "invalid" };
  const { client } = await requireAdmin(locale);
  const parsed = categorySchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "invalid" };
  const value = parsed.data;
  try {
    const { error } = await client.rpc("admin_save_category", {
      target_code: value.code,
      expected_revision: value.revision,
      category_name_ru: value.nameRu,
      category_name_he: value.nameHe,
      category_active: value.active,
    });
    if (error)
      return {
        error:
          error.code === "23505"
            ? "duplicate"
            : error.code === "P0001"
              ? "conflict"
              : error.code === "P0002"
                ? "missing"
                : "unavailable",
      };
  } catch {
    return { error: "unavailable" };
  }
  // Category names can appear on any public profile and in either language.
  forgetPublicReferences("categories");
  revalidatePath("/", "layout");
  redirect(`/${locale}/admin/categories/${value.code}/edit?saved=1`);
}
