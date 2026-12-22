import { z } from "zod";
import {
  isBannerImage,
  BODY_LIMIT,
  BUTTON_DEFAULT,
  BUTTON_LIMIT,
  normalizeBannerUrl,
  TITLE_LIMIT,
} from "./presentation";

const field = z.string().trim().default("");
const formSchema = z.object({
  id: z
    .uuid()
    .optional()
    .or(z.literal("").transform(() => undefined)),
  title_ru: field,
  title_he: field,
  body_ru: field,
  body_he: field,
  url: field,
  button_ru: field,
  button_he: field,
  image_ru: z.string().refine(isBannerImage).or(z.literal("")).default(""),
  image_he: z.string().refine(isBannerImage).or(z.literal("")).default(""),
  show_sides: z.literal("yes").optional(),
  show_feed: z.literal("yes").optional(),
  active: z.literal("yes").optional(),
  starts_on: z.iso.date().or(z.literal("")).default(""),
  ends_on: z.iso.date().or(z.literal("")).default(""),
});

export type BannerError =
  | "title"
  | "body"
  | "url"
  | "button"
  | "place"
  | "dates"
  | "invalid"
  | "missing"
  | "unavailable";
export type BannerFormState = {
  status: "idle" | "error";
  error?: BannerError;
  count: number;
};

const fits = (limit: number, ...values: string[]) =>
  values.every((value) => value.length >= 1 && value.length <= limit);

/** The row to store, or which part of the form to correct. */
export function readBannerForm(form: FormData, origin: string) {
  // Browsers send line breaks as CRLF, which would count twice.
  const entries = Object.fromEntries(
    [...form].map(([key, value]) => [
      key,
      typeof value === "string" ? value.replace(/\r\n?/g, "\n") : value,
    ]),
  );
  const parsed = formSchema.safeParse(entries);
  if (!parsed.success) return { error: "invalid" as const };
  const { id, ...data } = parsed.data;
  if (!fits(TITLE_LIMIT, data.title_ru, data.title_he))
    return { error: "title" as const };
  const picture = Boolean(data.image_ru || data.image_he);
  if (
    [data.body_ru, data.body_he].some((body) =>
      body ? body.length > BODY_LIMIT : !picture,
    )
  )
    return { error: "body" as const };
  const url = normalizeBannerUrl(data.url, origin);
  if (url === null) return { error: "url" as const };
  const button_ru = url && (data.button_ru || BUTTON_DEFAULT.ru);
  const button_he = url && (data.button_he || BUTTON_DEFAULT.he);
  if (url && !fits(BUTTON_LIMIT, button_ru, button_he))
    return { error: "button" as const };
  if (!data.show_sides && !data.show_feed) return { error: "place" as const };
  if (data.starts_on && data.ends_on && data.ends_on < data.starts_on)
    return { error: "dates" as const };
  return {
    id,
    row: {
      title_ru: data.title_ru,
      title_he: data.title_he,
      body_ru: data.body_ru,
      body_he: data.body_he,
      url,
      button_ru,
      button_he,
      image_ru: data.image_ru,
      image_he: data.image_he,
      show_sides: Boolean(data.show_sides),
      show_feed: Boolean(data.show_feed),
      active: Boolean(data.active),
      starts_on: data.starts_on || null,
      ends_on: data.ends_on || null,
    },
  };
}
