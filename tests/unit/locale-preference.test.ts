import { expect, it } from "vitest";
import {
  isPreviewBot,
  preferredLocale,
  shareLinkLocale,
} from "../../src/i18n/preference";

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

it("gives link previews Hebrew even from a Russian phone, unless the link asks", () => {
  const ru = { saved: undefined, acceptLanguage: "ru-RU,ru;q=0.9" };
  for (const userAgent of [
    "WhatsApp/2.24.1 i",
    "facebookexternalhit/1.1 Facebot Twitterbot/1.0",
    "TelegramBot (like TwitterBot)",
  ])
    expect(shareLinkLocale({ ...ru, asked: null, userAgent })).toBe("he");
  expect(
    shareLinkLocale({ ...ru, asked: "ru", userAgent: "WhatsApp/2.24.1 i" }),
  ).toBe("ru");
  expect(
    shareLinkLocale({ ...ru, asked: null, userAgent: "Mozilla/5.0 (iPhone)" }),
  ).toBe("ru");
  expect(
    shareLinkLocale({ ...ru, asked: "he", userAgent: "Mozilla/5.0 (iPhone)" }),
  ).toBe("he");
  expect(isPreviewBot(null)).toBe(false);
});
