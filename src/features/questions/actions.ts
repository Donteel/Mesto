"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isLocale, type Locale } from "@/i18n/config";
import { createClient } from "@/lib/supabase/server";
import { requireStaff } from "@/features/admin/access";
import {
  adminAnswerSchema,
  adminDeleteSchema,
  adminQuestionSchema,
  answerSchema,
  askSchema,
  questionSlug,
  type AdminState,
  type AnswerState,
  type AskState,
} from "./schema";

function refresh(slug?: string) {
  for (const language of ["ru", "he"]) {
    revalidatePath(`/${language}/questions`);
    if (slug) revalidatePath(`/${language}/questions/${slug}`);
    revalidatePath(`/${language}/admin/questions`);
  }
  revalidatePath("/sitemap.xml");
}

export async function askQuestion(
  locale: Locale,
  _previous: AskState,
  form: FormData,
): Promise<AskState> {
  if (!isLocale(locale)) return { status: "error", error: "invalid" };
  const parsed = askSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { status: "error", error: "invalid" };
  try {
    // The visitor's own session (if any) is used, so the database can rate-limit it.
    const client = await createClient(locale);
    const result = await client.rpc("submit_question", {
      question_locale: locale,
      question_title: parsed.data.title,
      question_body: parsed.data.body,
      question_section: parsed.data.section,
      proposed_slug: questionSlug(parsed.data.title),
      question_category: parsed.data.category || undefined,
    });
    if (result.error)
      return {
        status: "error",
        error:
          result.error.code === "54000"
            ? "busy"
            : result.error.code === "22P02"
              ? "links"
              : result.error.code === "22023"
                ? "invalid"
                : "unavailable",
      };
    // Published at once: refresh the list, the page and the sitemap.
    refresh(typeof result.data === "string" ? result.data : undefined);
    return {
      status: "sent",
      slug: typeof result.data === "string" ? result.data : undefined,
    };
  } catch {
    return { status: "error", error: "unavailable" };
  }
}

export async function answerQuestion(
  locale: Locale,
  slug: string,
  _previous: AnswerState,
  form: FormData,
): Promise<AnswerState> {
  if (!isLocale(locale)) return { status: "error", error: "invalid" };
  const raw = Object.fromEntries(form);
  const parsed = answerSchema.safeParse(raw);
  if (!parsed.success)
    return {
      status: "error",
      error:
        typeof raw.body === "string" && raw.body.trim().length < 20
          ? "short"
          : "invalid",
    };
  try {
    const client = await createClient(locale);
    const result = await client.rpc("submit_answer", {
      target_question: parsed.data.questionId,
      answer_body: parsed.data.body,
    });
    if (result.error) {
      const code = result.error.code;
      return {
        status: "error",
        error:
          code === "42501"
            ? "page"
            : code === "23505"
              ? "duplicate"
              : code === "54000"
                ? "busy"
                : code === "22P02"
                  ? "links"
                  : code === "22023"
                    ? "short"
                    : "unavailable",
      };
    }
    refresh(slug);
    return { status: "sent" };
  } catch {
    return { status: "error", error: "unavailable" };
  }
}

export async function saveQuestion(
  locale: Locale,
  _previous: AdminState,
  form: FormData,
): Promise<AdminState> {
  if (!isLocale(locale)) return { status: "error", error: "invalid" };
  const { client } = await requireStaff(locale, "questions.edit");
  const parsed = adminQuestionSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { status: "error", error: "invalid" };
  const { id, category, city, ...fields } = parsed.data;
  const row = { ...fields, category_code: category, city_code: city };
  let savedId = id;
  try {
    const before = id
      ? await client
          .from("qa_questions")
          .select("slug")
          .eq("id", id)
          .maybeSingle()
      : null;
    const result = id
      ? await client
          .from("qa_questions")
          .update(row)
          .eq("id", id)
          .select("id")
          .single()
      : await client.from("qa_questions").insert(row).select("id").single();
    if (result.error) {
      if (result.error.code === "23505")
        return {
          status: "error",
          error: result.error.message.includes("topic") ? "topic" : "slug",
        };
      return { status: "error", error: "unavailable" };
    }
    savedId = result.data.id;
    refresh(fields.slug);
    if (before?.data?.slug && before.data.slug !== fields.slug)
      refresh(before.data.slug);
  } catch {
    return { status: "error", error: "unavailable" };
  }
  if (!id) redirect(`/${locale}/admin/questions/${savedId}`);
  return { status: "saved", id: savedId };
}

export async function saveAnswer(
  locale: Locale,
  _previous: AdminState,
  form: FormData,
): Promise<AdminState> {
  if (!isLocale(locale)) return { status: "error", error: "invalid" };
  const { client } = await requireStaff(locale, "questions.edit");
  const parsed = adminAnswerSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { status: "error", error: "invalid" };
  const { id, questionId, body, status } = parsed.data;
  try {
    const result = id
      ? await client.from("qa_answers").update({ body, status }).eq("id", id)
      : await client.from("qa_answers").insert({
          question_id: questionId,
          author_kind: "team",
          body,
          status,
        });
    if (result.error) return { status: "error", error: "unavailable" };
    const question = await client
      .from("qa_questions")
      .select("slug")
      .eq("id", questionId)
      .maybeSingle();
    refresh(question.data?.slug);
    revalidatePath(`/${locale}/admin/questions/${questionId}`);
  } catch {
    return { status: "error", error: "unavailable" };
  }
  return { status: "saved" };
}

/** Quick moderation from the list: show (publish) or hide (reject) one item. */
export async function setStatus(locale: Locale, form: FormData) {
  if (!isLocale(locale)) return false;
  const { client } = await requireStaff(locale, "questions.moderate");
  const kind = form.get("kind");
  const id = String(form.get("id") ?? "");
  const status = form.get("status");
  if (
    (kind !== "question" && kind !== "answer") ||
    !/^[0-9a-f-]{36}$/.test(id) ||
    (status !== "published" && status !== "rejected")
  )
    return false;
  const result = await client
    .from(kind === "question" ? "qa_questions" : "qa_answers")
    .update({ status })
    .eq("id", id)
    .select("id");
  if (result.error || !result.data.length) return false;
  refresh();
  for (const language of ["ru", "he"])
    revalidatePath(`/${language}/questions`, "layout");
  return true;
}

export async function deleteItem(locale: Locale, form: FormData) {
  if (!isLocale(locale)) return false;
  const { client } = await requireStaff(locale, "questions.moderate");
  const parsed = adminDeleteSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return false;
  const table = parsed.data.kind === "question" ? "qa_questions" : "qa_answers";
  const removed = await client
    .from(table)
    .delete()
    .eq("id", parsed.data.id)
    .select("id");
  if (removed.error || !removed.data.length) return false;
  refresh();
  for (const language of ["ru", "he"])
    revalidatePath(`/${language}/questions`, "layout");
  if (parsed.data.kind === "question") redirect(`/${locale}/admin/questions`);
  if (parsed.data.questionId)
    revalidatePath(`/${locale}/admin/questions/${parsed.data.questionId}`);
  return true;
}
