import { describe, expect, it } from "vitest";
import { localizedAlternates } from "../../src/features/seo/metadata";

describe("canonical and hreflang", () => {
  it("points the Russian and Hebrew pages of a profile at each other", () => {
    const ru = localizedAlternates("https://mesto-dev.com", "ru", "/p/anna");
    const he = localizedAlternates("https://mesto-dev.com", "he", "/p/anna");
    expect(ru.canonical).toBe("https://mesto-dev.com/ru/p/anna");
    expect(he.canonical).toBe("https://mesto-dev.com/he/p/anna");
    expect(ru.languages).toEqual(he.languages);
    expect(ru.languages).toEqual({
      ru: "https://mesto-dev.com/ru/p/anna",
      he: "https://mesto-dev.com/he/p/anna",
      "x-default": "https://mesto-dev.com/ru/p/anna",
    });
  });
});
