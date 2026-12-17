import "server-only";
import { cache } from "react";
import type { Locale } from "@/i18n/config";
import { publicClient } from "@/lib/supabase/public";
import { readPublicReferences } from "@/features/references/data";
import type { createClient } from "@/lib/supabase/server";
import {
  QUESTIONS_PAGE_SIZE,
  slugSchema,
  type QuestionFilters,
  type Section,
} from "./schema";

const listColumns =
  "id,slug,locale,section,title,city_code,answer_count,has_team_answer,published_at";

// Escapes LIKE wildcards so the search text is matched literally.
const likeText = (text: string) => `%${text.replace(/[\\%_]/g, "\\$&")}%`;

export async function readQuestionList(
  locale: Locale,
  filters: QuestionFilters,
) {
  let query = publicClient()
    .from("qa_questions")
    .select(listColumns, { count: "exact" })
    .eq("locale", locale);
  if (filters.section) query = query.eq("section", filters.section);
  if (filters.q) query = query.ilike("title", likeText(filters.q));
  const from = (filters.page - 1) * QUESTIONS_PAGE_SIZE;
  const result = await query
    .order("published_at", { ascending: false })
    .order("id")
    .range(from, from + QUESTIONS_PAGE_SIZE - 1);
  if (result.error?.code === "PGRST103") return { rows: [], count: 0 };
  if (result.error) throw new Error("Unable to load questions");
  return { rows: result.data, count: result.count ?? 0 };
}

export const readQuestion = cache(async (slug: string) => {
  if (!slugSchema.safeParse(slug).success) return null;
  const { data, error } = await publicClient()
    .from("qa_questions")
    .select(
      "id,slug,locale,topic,section,title,body,category_code,city_code,answer_count,asked_by_team,published_at,updated_at",
    )
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error("Unable to load question");
  return data;
});

export const readAnswers = cache(async (questionId: string) => {
  const { data, error } = await publicClient().rpc("qa_public_answers", {
    target_question: questionId,
  });
  if (error) throw new Error("Unable to load answers");
  return data ?? [];
});

/** The same topic in the other language, if it is published. */
export const readTopicPair = cache(async (topic: string, locale: Locale) => {
  const { data, error } = await publicClient()
    .from("qa_questions")
    .select("slug")
    .eq("topic", topic)
    .eq("locale", locale)
    .maybeSingle();
  if (error) throw new Error("Unable to load question pair");
  return data?.slug ?? null;
});

export async function readRelated(
  locale: Locale,
  section: Section,
  exceptId: string,
) {
  const { data, error } = await publicClient()
    .from("qa_questions")
    .select("slug,title")
    .eq("locale", locale)
    .eq("section", section)
    .neq("id", exceptId)
    .order("answer_count", { ascending: false })
    .order("published_at", { ascending: false })
    .limit(5);
  if (error) throw new Error("Unable to load related questions");
  return data;
}

/** Masters for the "find a master" block: same category, the question's city if any. */
export async function readMastersFor(category: string, city: string | null) {
  const result = await publicClient()
    .rpc(
      "search_catalog",
      { search_text: "", category, city: city ?? undefined },
      { count: "exact" },
    )
    .select("slug,display_name,avatar_asset_id,theme_color")
    .range(0, 2);
  if (result.error) return { masters: [], count: 0 };
  return { masters: result.data ?? [], count: result.count ?? 0 };
}

export const readQuestionLabels = cache(async (locale: Locale) => {
  const [categories, cities] = await Promise.all([
    readPublicReferences("categories", locale),
    readPublicReferences("cities", locale),
  ]);
  const label = (row: { name_ru: string; name_he: string }) =>
    locale === "he" ? row.name_he : row.name_ru;
  return {
    categories: categories.map((row) => ({
      code: row.code,
      label: label(row),
    })),
    cities: cities.map((row) => ({ code: row.code, label: label(row) })),
  };
});

type Client = Awaited<ReturnType<typeof createClient>>;

/** Own answer of the signed-in master, so the page can say it is on review. */
export async function readOwnAnswer(
  client: Client,
  questionId: string,
  userId: string,
) {
  const { data } = await client
    .from("qa_answers")
    .select("status")
    .eq("question_id", questionId)
    .eq("author_id", userId)
    .neq("status", "rejected")
    .maybeSingle();
  return data?.status ?? null;
}

/** Whether the signed-in account has a visible master page. */
export async function hasVisiblePage(client: Client, userId: string) {
  const { data } = await client
    .from("profiles")
    .select("profile_publications(published_slug,moderation_blocked)")
    .eq("owner_id", userId)
    .maybeSingle();
  const publication = data?.profile_publications as
    | { published_slug: string | null; moderation_blocked: boolean }
    | { published_slug: string | null; moderation_blocked: boolean }[]
    | null
    | undefined;
  const row = Array.isArray(publication) ? publication[0] : publication;
  return Boolean(row?.published_slug && !row.moderation_blocked);
}

export async function readAdminQuestions(client: Client) {
  const { data, error } = await client
    .from("qa_questions")
    .select(
      "id,slug,locale,section,title,status,answer_count,asked_by_team,created_at,published_at",
    )
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw new Error("Unable to load questions");
  // Masters' answers: the ones still waiting from before instant publishing,
  // then the latest published and hidden ones, so the team can hide spam.
  const answers = await client
    .from("qa_answers")
    .select(
      "id,question_id,body,status,created_at,profiles(display_name,slug),qa_questions(title,slug,locale)",
    )
    .eq("author_kind", "master")
    .order("created_at", { ascending: false })
    .limit(100);
  if (answers.error) throw new Error("Unable to load answers");
  return {
    questions: data,
    pendingAnswers: answers.data.filter((row) => row.status === "pending"),
    recentAnswers: answers.data
      .filter((row) => row.status !== "pending")
      .slice(0, 30),
  };
}

export async function readAdminQuestion(client: Client, id: string) {
  const { data, error } = await client
    .from("qa_questions")
    .select(
      "id,slug,locale,topic,section,title,body,category_code,city_code,status",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("Unable to load question");
  if (!data) return null;
  const answers = await client
    .from("qa_answers")
    .select("id,author_kind,body,status,created_at,profiles(display_name,slug)")
    .eq("question_id", id)
    .order("created_at");
  if (answers.error) throw new Error("Unable to load answers");
  return { question: data, answers: answers.data };
}
