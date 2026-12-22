import type { Section } from "./schema";

/** A question card in the feed. */
export type FeedQuestion = {
  slug: string;
  title: string;
  /** Start of the first answer, or the question's details. */
  text: string;
  section: Section;
  category: string | null;
  answers: number;
};

/** One line for the card: list items are divided by "; ". */
export function cardText(text: string) {
  return text
    .replace(/([.:!?…;,])\s*\n\s*/g, "$1 ")
    .replace(/\s*\n\s*/g, "; ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 400);
}

const EVERY = 3;
const AT_END = 3;
const DAY = 86_400_000;

/**
 * After how many post cards each question card goes: one after every three,
 * and on the last page enough to show at least three questions.
 */
export function questionSlots(postCards: number, last: boolean) {
  const slots: number[] = [];
  for (let after = EVERY; after <= postCards; after += EVERY) slots.push(after);
  if (last) while (slots.length < AT_END) slots.push(postCards);
  return slots;
}

/** How many question cards the earlier pages of the feed already showed. */
export function questionOffset(value: string | string[] | undefined) {
  return typeof value === "string" && /^\d{1,3}$/.test(value)
    ? Number(value)
    : 0;
}

/**
 * Unanswered and new questions first (newest on top); the rest take turns,
 * starting from another place every day.
 */
export function orderFeedQuestions<
  T extends { answer_count: number; published_at: string | null },
>(rows: T[], now = new Date()) {
  const first = (row: T) =>
    row.answer_count === 0 ||
    now.getTime() - Date.parse(row.published_at ?? "") < 14 * DAY;
  const rest = rows.filter((row) => !first(row));
  const start = rest.length
    ? (Math.floor(now.getTime() / DAY) * AT_END) % rest.length
    : 0;
  return [...rows.filter(first), ...rest.slice(start), ...rest.slice(0, start)];
}

export type RelatedRow = {
  id: string;
  slug: string;
  title: string;
  section: string;
  category_code: string | null;
  published_at: string | null;
};

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Up to `size` questions: the same category, then the same section. All
 * questions stand in one circle and each always links to the next one, so no
 * question is left without a link from another.
 */
export function pickRelated<T extends RelatedRow>(
  current: RelatedRow,
  rows: T[],
  size = 5,
): T[] {
  const order = (a: RelatedRow, b: RelatedRow) =>
    compare(a.section, b.section) ||
    compare(a.category_code ?? "", b.category_code ?? "") ||
    compare(a.published_at ?? "", b.published_at ?? "") ||
    compare(a.id, b.id);
  const others = rows.filter((row) => row.id !== current.id).sort(order);
  const start = others.findIndex((row) => order(row, current) > 0);
  const circle =
    start < 0 ? others : [...others.slice(start), ...others.slice(0, start)];
  const [next] = circle;
  if (!next) return [];
  const section = circle.filter((row) => row.section === current.section);
  const category = section.filter(
    (row) =>
      current.category_code && row.category_code === current.category_code,
  );
  const picked = [...new Set([...category, ...section])].slice(0, size);
  if (picked.includes(next)) return picked;
  return [...picked.slice(0, size - 1), next];
}
