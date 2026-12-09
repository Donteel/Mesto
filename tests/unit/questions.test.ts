import { expect, it } from "vitest";
import { questionSlug, questionFilters } from "@/features/questions/schema";
import { plainAnswer } from "@/features/questions/answer-text";

it("builds latin addresses from Russian titles", () => {
  expect(questionSlug("Сколько стоит маникюр с гель-лаком в Хайфе?")).toBe(
    "skolko-stoit-manikyur-s-gel-lakom-v-hayfe",
  );
});

it("gives Hebrew titles a short random address", () => {
  expect(questionSlug("כמה עולה חשמלאי?", () => 0.5)).toMatch(
    /^q-[a-z0-9]{6}$/,
  );
});

it("parses list filters and rejects unknown sections", () => {
  expect(questionFilters.parse({ q: "  электрик  ", section: "home" })).toEqual(
    {
      q: "электрик",
      section: "home",
      page: 1,
    },
  );
  expect(questionFilters.safeParse({ section: "x" }).success).toBe(false);
});

it("strips list markers for structured data", () => {
  expect(plainAnswer("Цены:\n\n- 100 ₪\n- 200 ₪")).toBe("Цены:\n100 ₪\n200 ₪");
});
