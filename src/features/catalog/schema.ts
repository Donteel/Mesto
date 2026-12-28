import { z } from "zod";

export const PAGE_SIZE = 12;
export type SearchParams = Record<string, string | string[] | undefined>;
const scalar = (value: unknown) => (value === undefined ? "" : value);
export const catalogSchema = z.object({
  q: z.preprocess(
    scalar,
    z
      .string()
      .trim()
      .transform((s) => s.normalize("NFC").replace(/\s+/g, " "))
      .pipe(z.string().max(120)),
  ),
  city: z.preprocess(scalar, z.string().regex(/^(?:[a-z][a-z0-9-]{0,59})?$/)),
  category: z.preprocess(
    scalar,
    z.string().regex(/^(?:[a-z0-9][a-z0-9-]{0,59})?$/),
  ),
  // Anything unknown means the usual order.
  sort: z.enum(["", "rating"]).catch(""),
  page: z.preprocess(
    (v) => (v === undefined || v === "" ? "1" : v),
    z
      .string()
      .regex(/^[1-9]\d{0,4}$/)
      .transform(Number)
      .pipe(z.number().max(10000)),
  ),
});
export type CatalogFilters = z.infer<typeof catalogSchema>;
export function catalogHref(
  locale: string,
  filters: CatalogFilters,
  page = filters.page,
) {
  const query = new URLSearchParams({ view: "catalog" });
  query.set("city", filters.city);
  for (const key of ["q", "city", "category"] as const)
    if (filters[key]) query.set(key, filters[key]);
  if (filters.sort) query.set("sort", filters.sort);
  if (page > 1) query.set("page", String(page));
  return `/${locale}${query.size ? `?${query}` : ""}`;
}
