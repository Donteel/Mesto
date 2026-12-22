import "server-only";
import { cache } from "react";
import type { Locale } from "@/i18n/config";
import { publicClient } from "@/lib/supabase/public";
import { readPublicReferences } from "@/features/references/data";
import type { createClient } from "@/lib/supabase/server";
import { plainAnswer } from "./answer-text";
import {
  cardText,
  orderFeedQuestions,
  pickRelated,
  type FeedQuestion,
  type RelatedRow,
} from "./selection";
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

/** Questions close to this one; see pickRelated for the rules. */
export async function readRelated(locale: Locale, question: RelatedRow) {
  const { data, error } = await publicClient()
    .from("qa_questions")
    .select("id,slug,title,section,category_code,published_at")
    .eq("locale", locale)
    .order("published_at", { ascending: false })
    .order("id")
    .limit(1000);
  if (error) throw new Error("Unable to load related questions");
  return pickRelated(question, data);
}

/**
 * Question cards for the feed, in the page's language. They read the original
 * questions; nothing is copied. A failure must never take the feed down.
 */
export async function readFeedQuestions(
  locale: Locale,
  offset: number,
  count: number,
): Promise<FeedQuestion[]> {
  if (count < 1) return [];
  try {
    const { data, error } = await publicClient()
      .from("qa_questions")
      .select(
        "id,slug,title,body,section,category_code,answer_count,published_at",
      )
      .eq("locale", locale)
      .order("published_at", { ascending: false })
      .order("id")
      .limit(200);
    if (error) throw new Error("Unable to load feed questions");
    const rows = orderFeedQuestions(data).slice(offset, offset + count);
    const [labels, answers] = await Promise.all([
      readQuestionLabels(locale),
      Promise.all(
        rows.map((row) => (row.answer_count ? readAnswers(row.id) : [])),
      ),
    ]);
    return rows.map((row, index) => ({
      slug: row.slug,
      title: row.title,
      text: cardText(
        answers[index][0] ? plainAnswer(answers[index][0].body) : row.body,
      ),
      section: row.section as Section,
      category:
        labels.categories.find((item) => item.code === row.category_code)
          ?.label ?? null,
      answers: answers[index].length,
    }));
  } catch {
    console.error("Feed questions unavailable");
    return [];
  }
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

/** Visitors' new questions in the signed-in master's categories. */
export async function readCategoryQuestions(client: Client, locale: Locale) {
  const { data, error } = await client.rpc("own_category_questions", {
    question_locale: locale,
  });
  if (error) throw new Error("Unable to load questions for the master");
  return data;
}

/** Own answer of the signed-in account: one answer per question. */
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

export async function readAdminQuestions(client: Client) {
  const { data, error } = await client
    .from("qa_questions")
    .select(
      "id,slug,locale,section,title,status,answer_count,asked_by_team,created_at,published_at",
    )
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw new Error("Unable to load questions");
  // Masters' and users' answers: the ones still waiting from before instant publishing,
  // then the latest published and hidden ones, so the team can hide spam.
  const answers = await client
    .from("qa_answers")
    .select(
      "id,question_id,author_kind,body,status,created_at,profiles(display_name,slug),qa_questions(title,slug,locale)",
    )
    .in("author_kind", ["master", "user"])
    .order("created_at", { ascending: false })
    .limit(100);
  if (answers.error) throw new Error("Unable to load answers");
  const rows = await withUserNames(client, answers.data);
  return {
    questions: data,
    pendingAnswers: rows.filter((row) => row.status === "pending"),
    recentAnswers: rows.filter((row) => row.status !== "pending").slice(0, 30),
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
  return {
    question: data,
    answers: await withUserNames(client, answers.data),
  };
}

/** Adds the account name to users' answers (readable by admins only). */
async function withUserNames<T extends { id: string; author_kind: string }>(
  client: Client,
  rows: T[],
): Promise<(T & { user_name: string | null })[]> {
  const ids = rows
    .filter((row) => row.author_kind === "user")
    .map((row) => row.id);
  const names = new Map<string, string | null>();
  if (ids.length) {
    const { data } = await client.rpc("qa_answer_user_names", {
      answer_ids: ids,
    });
    for (const row of data ?? []) names.set(row.id, row.user_name);
  }
  return rows.map((row) => ({ ...row, user_name: names.get(row.id) ?? null }));
}
