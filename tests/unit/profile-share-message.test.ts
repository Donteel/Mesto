import { describe, expect, it } from "vitest";
import {
  shareMessage,
  telegramMessageUrl,
  whatsappMessageUrl,
} from "../../src/features/profiles/share-message";

const page = "https://mesto-dev.com/p/anna";

describe("sharing the own page", () => {
  it("carries only the link to the own page", () => {
    for (const locale of ["ru", "he"] as const)
      expect(shareMessage(locale, page).match(/https?:\/\/\S+/g)).toEqual([
        page,
      ]);
  });
  it("sends the whole message to WhatsApp", () => {
    expect(
      new URL(whatsappMessageUrl("ru", page)).searchParams.get("text"),
    ).toBe(`Привет! Теперь я на Mesto, вот моя страница: ${page}`);
  });
  it("gives Telegram the link apart from the text", () => {
    const url = new URL(telegramMessageUrl("ru", page));
    expect(url.origin + url.pathname).toBe("https://t.me/share/url");
    expect(url.searchParams.get("url")).toBe(page);
    expect(url.searchParams.get("text")).toBe(
      "Привет! Теперь я на Mesto, вот моя страница",
    );
  });
});
