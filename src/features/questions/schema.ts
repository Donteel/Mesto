import { z } from "zod";

export const SECTIONS = [
  "beauty",
  "home",
  "health",
  "kids",
  "events",
  "pets",
  "pros",
  "other",
] as const;
export type Section = (typeof SECTIONS)[number];
export const QUESTIONS_PAGE_SIZE = 20;

const scalar = (value: unknown) => (value === undefined ? "" : value);
export const questionFilters = z.object({
  q: z.preprocess(
    scalar,
    z
      .string()
      .trim()
      .transform((s) => s.normalize("NFC").replace(/\s+/g, " "))
      .pipe(z.string().max(120)),
  ),
  section: z.preprocess(scalar, z.union([z.enum(SECTIONS), z.literal("")])),
  page: z.preprocess(
    (v) => (v === undefined || v === "" ? "1" : v),
    z
      .string()
      .regex(/^[1-9]\d{0,3}$/)
      .transform(Number),
  ),
});
export type QuestionFilters = z.infer<typeof questionFilters>;

export const slugSchema = z
  .string()
  .min(3)
  .max(120)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

export const askSchema = z.object({
  title: z.string().trim().min(10).max(200),
  body: z.string().trim().max(3000).default(""),
  section: z.enum(SECTIONS),
  /** Which masters the question is for; may be left out. */
  category: z
    .string()
    .regex(/^(?:[a-z0-9][a-z0-9-]{0,59})?$/)
    .default(""),
  // Hidden field people do not see; bots fill it in.
  website: z.string().max(0).default(""),
});
export type AskState = {
  status: "idle" | "sent" | "error";
  error?: "invalid" | "links" | "busy" | "unavailable";
  /** Address of the published question. */
  slug?: string;
};

export const answerSchema = z.object({
  questionId: z.uuid(),
  body: z.string().trim().min(20).max(5000),
});
export type AnswerState = {
  status: "idle" | "sent" | "error";
  error?:
    | "invalid"
    | "short"
    | "links"
    | "page"
    | "duplicate"
    | "busy"
    | "unavailable";
};

const optionalCode = z
  .string()
  .regex(/^(?:[a-z0-9][a-z0-9-]{0,59})?$/)
  .transform((v) => v || null);
export const adminQuestionSchema = z.object({
  id: z.union([z.uuid(), z.literal("")]),
  slug: slugSchema,
  locale: z.enum(["ru", "he"]),
  topic: z
    .string()
    .regex(/^(?:[a-z0-9]+(-[a-z0-9]+)*)?$/)
    .max(80)
    .transform((v) => v || null),
  section: z.enum(SECTIONS),
  title: z.string().trim().min(10).max(200),
  body: z.string().trim().max(3000),
  category: optionalCode,
  city: optionalCode,
  status: z.enum(["pending", "published", "rejected"]),
});
export const adminAnswerSchema = z.object({
  id: z.union([z.uuid(), z.literal("")]),
  questionId: z.uuid(),
  body: z.string().trim().min(20).max(5000),
  status: z.enum(["pending", "published", "rejected"]),
});
export const adminDeleteSchema = z.object({
  kind: z.enum(["question", "answer"]),
  id: z.uuid(),
  questionId: z.union([z.uuid(), z.literal("")]),
});
export type AdminState = {
  status: "idle" | "saved" | "error";
  error?: "invalid" | "slug" | "topic" | "unavailable";
  id?: string;
};

const ru: Record<string, string> = {
  а: "a",
  б: "b",
  в: "v",
  г: "g",
  д: "d",
  е: "e",
  ё: "e",
  ж: "zh",
  з: "z",
  и: "i",
  й: "y",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "h",
  ц: "ts",
  ч: "ch",
  ш: "sh",
  щ: "sch",
  ъ: "",
  ы: "y",
  ь: "",
  э: "e",
  ю: "yu",
  я: "ya",
};

/** Latin address for a question. Hebrew titles get a short random one. */
export function questionSlug(title: string, random = Math.random) {
  const latin = Array.from(title.toLowerCase())
    .map((char) => ru[char] ?? char)
    .join("")
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const words = latin.split("-").filter(Boolean).slice(0, 8).join("-");
  if (words.length >= 8) return words.slice(0, 90).replace(/-+$/, "");
  return `q-${Math.floor(random() * 36 ** 6)
    .toString(36)
    .padStart(6, "0")}`;
}
