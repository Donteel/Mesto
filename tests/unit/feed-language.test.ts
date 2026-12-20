import { expect, it } from "vitest";
import { textLanguage } from "@/features/feed/composer";

it("reads the post language from its letters", () => {
  expect(textLanguage("Скидка 15% до конца января", "he")).toBe("ru");
  expect(textLanguage("הנחה של 15% עד סוף ינואר", "ru")).toBe("he");
  expect(textLanguage("Ремонт ванной, שיפוץ", "he")).toBe("ru");
  expect(textLanguage("15% -> 900", "he")).toBe("he");
});

it("keeps the feed position in a short cursor", async () => {
  const { encodeFeedCursor, decodeFeedCursor } =
    await import("@/features/feed/schema");
  const cursor = {
    tier: 1,
    at: "2026-12-20T09:00:00.000Z",
    id: "6f1c2b0e-4a1d-4c55-9d1e-2f3a4b5c6d7e",
  };
  expect(decodeFeedCursor(encodeFeedCursor(cursor))).toEqual(cursor);
  expect(decodeFeedCursor("3_1766221200000_x")).toBeNull();
  expect(decodeFeedCursor(undefined)).toBeNull();
});
