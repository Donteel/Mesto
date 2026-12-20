"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/features/admin/access";
import { isLocale, type Locale } from "@/i18n/config";
import {
  newsIdSchema,
  newsDocumentFormSchema,
  newsRevisionSchema,
  newsManagementSchema,
  type NewsState,
} from "./schema";
import { cleanupNewsImages } from "./images.server";

function failure(code?: string): NewsState {
  return {
    error:
      code === "40001" || code === "PT409"
        ? "conflict"
        : code === "P0002"
          ? "missing"
          : code === "23514" || code === "22023"
            ? "invalid"
            : "unavailable",
  };
}
function invalidate(id: string) {
  for (const locale of ["ru", "he"]) {
    revalidatePath(`/${locale}/news`);
    revalidatePath(`/${locale}/news/${id}`);
    revalidatePath(`/${locale}/admin/news`);
    revalidatePath(`/${locale}/admin/news/${id}`);
  }
  revalidatePath("/sitemap.xml");
}
export async function saveNews(
  locale: Locale,
  id: string,
  revision: number,
  _previous: NewsState,
  form: FormData,
): Promise<NewsState> {
  if (!isLocale(locale)) return { error: "invalid" };
  const { client } = await requireStaff(locale, "news.edit");
  const parsed = newsDocumentFormSchema.safeParse(Object.fromEntries(form));
  if (
    !newsIdSchema.safeParse(id).success ||
    !newsRevisionSchema.safeParse(revision).success ||
    !parsed.success
  )
    return {
      error:
        !parsed.success &&
        parsed.error.issues.some(
          (issue) => issue.message === "translationsRequired",
        )
          ? "translations"
          : "invalid",
    };
  try {
    const result = await client.rpc("admin_save_news_document", {
      target_news_id: id,
      expected_revision: revision,
      news_title_ru: parsed.data.titleRu,
      news_document_ru: parsed.data.documentRu,
      news_title_he: parsed.data.titleHe,
      news_document_he: parsed.data.documentHe,
      publish_now: parsed.data.intent === "publish",
    });
    if (result.error) return failure(result.error.code);
  } catch {
    return { error: "unavailable" };
  }
  invalidate(id);
  redirect(
    `/${locale}/admin/news/${id}?${parsed.data.intent === "publish" ? "published" : "saved"}=1`,
  );
}
export async function manageNews(
  locale: Locale,
  id: string,
  revision: number,
  _previous: NewsState,
  form: FormData,
): Promise<NewsState> {
  if (!isLocale(locale)) return { error: "invalid" };
  const { client } = await requireStaff(locale, "news.moderate");
  const parsed = newsManagementSchema.safeParse({
    revision,
    operation: form.get("operation"),
  });
  if (!newsIdSchema.safeParse(id).success || !parsed.success)
    return { error: "invalid" };
  if (parsed.data.operation === "delete" && form.get("confirmed") !== "yes")
    return { error: "invalid" };
  try {
    const result = await client.rpc("admin_manage_news", {
      target_news_id: id,
      expected_revision: revision,
      operation: parsed.data.operation,
    });
    if (result.error) return failure(result.error.code);
  } catch {
    return { error: "unavailable" };
  }
  invalidate(id);
  await cleanupNewsImages();
  // Moderators work from the list: they cannot open the news editor.
  redirect(
    parsed.data.operation === "delete" || form.get("from") === "list"
      ? `/${locale}/admin/news`
      : `/${locale}/admin/news/${id}?unpublished=1`,
  );
}
