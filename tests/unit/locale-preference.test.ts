import { expect, it } from "vitest";
import { preferredLocale } from "../../src/i18n/preference";

it("honours a saved language over browser preferences", () => {
  expect(preferredLocale("ru", "he-IL,he;q=0.9")).toBe("ru");
  expect(preferredLocale("he", "ru-RU")).toBe("he");
});

it("selects the supported browser language by quality, including regional tags", () => {
  expect(
    preferredLocale(undefined, "en-US,en;q=0.9,he-IL;q=0.8,ru;q=0.5"),
  ).toBe("he");
  expect(preferredLocale(undefined, "he;q=0.2,ru-RU;q=0.9")).toBe("ru");
  expect(preferredLocale(undefined, "iw-IL")).toBe("he");
  expect(preferredLocale(undefined, "ru;q=0,he;q=0.7")).toBe("he");
});

it("falls back to Hebrew for missing, unsupported and malformed preferences", () => {
  expect(preferredLocale("invalid", null)).toBe("he");
  expect(preferredLocale(undefined, "en-US,fr;q=0.9")).toBe("he");
  expect(preferredLocale(undefined, "he;q=invalid")).toBe("he");
});
