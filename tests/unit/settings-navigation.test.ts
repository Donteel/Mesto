import { expect, it } from "vitest";
import {
  settingsHref,
  settingsReturnHref,
} from "../../src/features/settings/navigation";

it("preserves the source page and catalog filters", () => {
  const href = settingsHref("ru", "/ru", "view=catalog&q=repair&city=il-7700");
  const next = new URL(href, "https://mesto.test").searchParams.get("next");
  expect(settingsReturnHref("ru", next)).toBe(
    "/ru?view=catalog&q=repair&city=il-7700",
  );
  expect(settingsReturnHref("he", next)).toBe(
    "/he?view=catalog&q=repair&city=il-7700",
  );
});

it("returns to a conversation in the selected language", () => {
  expect(settingsReturnHref("he", "/ru/messages/123")).toBe("/he/messages/123");
});

it("preserves search terms containing spaces and localizes the login continuation", () => {
  expect(settingsReturnHref("he", "/ru?q=home%20repair")).toBe(
    "/he?q=home%20repair",
  );
  const result = new URL(
    settingsReturnHref(
      "he",
      "/ru/login?next=%2Fru%2Fmessages%2Fnew%3Fprofile%3Danna",
    ),
    "https://mesto.test",
  );
  expect(result.pathname).toBe("/he/login");
  expect(result.searchParams.get("next")).toBe("/he/messages/new?profile=anna");
});

it("rejects external, malformed and recursive return destinations", () => {
  for (const next of [
    null,
    undefined,
    "https://evil.test",
    "//evil.test",
    "/ru\\evil",
    "/ru/../admin",
    "/ru/%2e%2e/admin",
    "/ru/settings",
    "/he/settings?next=/ru",
    "/unsupported",
    "/ru\n/evil",
  ]) {
    expect(settingsReturnHref("ru", next)).toBe("/ru");
  }
  expect(settingsHref("he", "/he/settings", "next=/he/messages")).toBe(
    "/he/settings",
  );
});
