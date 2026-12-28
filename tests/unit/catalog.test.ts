import { describe, expect, it } from "vitest";
import { catalogSchema, catalogHref } from "../../src/features/catalog/schema";

describe("catalog URL validation", () => {
  it("normalizes multilingual whitespace and uses defaults", () => {
    expect(catalogSchema.parse({ q: "  Мастер   שלום  " })).toEqual({
      q: "Мастер שלום",
      city: "",
      category: "",
      sort: "",
      page: 1,
    });
  });
  it("rejects ambiguous, excessive and malformed parameters", () => {
    for (const input of [
      { q: ["a", "b"] },
      { q: "a".repeat(121) },
      { page: "0" },
      { page: "1e2" },
      { page: "10001" },
      { city: "tel-aviv),slug.neq.x" },
      { category: ["beauty"] },
    ])
      expect(catalogSchema.safeParse(input).success).toBe(false);
  });
  it("preserves literal symbols and encodes filters across pagination", () => {
    const filters = catalogSchema.parse({
      q: "100% _ & שלום",
      city: "tel-aviv",
      category: "beauty",
    });
    const url = new URL(catalogHref("he", filters, 2), "https://mesto.test");
    expect(url.searchParams.get("q")).toBe(filters.q);
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("city")).toBe("tel-aviv");
    expect(catalogHref("ru", catalogSchema.parse({}))).toBe(
      "/ru?view=catalog&city=",
    );
  });
});
