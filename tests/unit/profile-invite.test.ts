import { describe, expect, it, vi } from "vitest";
import {
  inviteMessage,
  mastersInviteUrl,
  shareInvite,
  telegramInviteUrl,
  whatsappInviteUrl,
} from "../../src/features/profiles/invite";

const masters = "https://mesto-dev.com/masters";
const page = "https://mesto-dev.com/p/anna";

describe("invite friends", () => {
  it("links to the language-free specialist landing", () => {
    expect(mastersInviteUrl("https://mesto-dev.com/ru/dashboard")).toBe(
      masters,
    );
  });
  it("includes the own page only when it is visible", () => {
    for (const locale of ["ru", "he"] as const) {
      const withPage = inviteMessage(locale, masters, page);
      expect(withPage).toContain(page);
      expect(withPage).toContain(masters);
      const without = inviteMessage(locale, masters, null);
      expect(without).toContain(masters);
      expect(without).not.toContain("/p/");
    }
  });
  it("builds WhatsApp and Telegram links without losing text", () => {
    const text = inviteMessage("ru", masters, page);
    expect(new URL(whatsappInviteUrl(text)).searchParams.get("text")).toBe(
      text,
    );
    const tg = new URL(telegramInviteUrl(page, text));
    expect(tg.origin + tg.pathname).toBe("https://t.me/share/url");
    expect(tg.searchParams.get("url")).toBe(page);
    expect(tg.searchParams.get("text")).toContain(masters);
    expect(tg.searchParams.get("text")).not.toContain(page);
  });
  it("shares through the share sheet, else copies the text", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn().mockResolvedValue(undefined);
    expect(await shareInvite("hi", { share, clipboard: { writeText } })).toBe(
      "shared",
    );
    expect(share).toHaveBeenCalledWith({ title: "Mesto", text: "hi" });
    expect(
      await shareInvite("hi", { share, clipboard: { writeText } }, true),
    ).toBe("copied");
    expect(writeText).toHaveBeenCalledWith("hi");
    const abort = vi
      .fn()
      .mockRejectedValue(Object.assign(new Error(), { name: "AbortError" }));
    expect(await shareInvite("hi", { share: abort })).toBe("cancelled");
    expect(await shareInvite("hi", {})).toBe("manual");
  });
});
