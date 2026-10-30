import { describe, expect, it } from "vitest";
import { matchesCategory } from "../../src/features/categories/search";

describe("category search", () => {
  it("finds common specialist names and tattoo removal synonyms", () => {
    expect(
      matchesCategory({ code: "tattoo", label: "Татуировки" }, "тату мастер"),
    ).toBe(true);
    expect(
      matchesCategory(
        { code: "tattoo-removal", label: "Удаление татуировок" },
        "сведение тату",
      ),
    ).toBe(true);
    expect(
      matchesCategory(
        { code: "manual-therapy", label: "Мануальная терапия" },
        "мануальный терапевт",
      ),
    ).toBe(true);
  });
  it("matches bilingual names, any word order, case and ё", () => {
    const option = { code: "example", label: "תיקון", search: "Ремонт колёс" };
    expect(matchesCategory(option, "КОЛЕС ремонт")).toBe(true);
    expect(matchesCategory(option, "תיקון")).toBe(true);
    expect(matchesCategory(option, "ремонт тату")).toBe(false);
    expect(matchesCategory(option, "   ")).toBe(true);
  });
});
