import { expect, it } from "vitest";
import { textLanguage } from "@/features/feed/composer";

it("reads the post language from its letters", () => {
  expect(textLanguage("Скидка 15% до конца января", "he")).toBe("ru");
  expect(textLanguage("הנחה של 15% עד סוף ינואר", "ru")).toBe("he");
  expect(textLanguage("Ремонт ванной, שיפוץ", "he")).toBe("ru");
  expect(textLanguage("15% -> 900", "he")).toBe("he");
});
