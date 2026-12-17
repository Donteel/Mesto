import { describe, expect, it } from "vitest";
import {
  whatsappContactUrl,
  whatsappGreeting,
} from "../../src/features/profiles/whatsapp-contact";

describe("WhatsApp contact link", () => {
  it("opens the master's chat with a Russian greeting on a Russian page", () => {
    const link = new URL(whatsappContactUrl("+972501234567", "ru"));
    expect(link.origin + link.pathname).toBe("https://wa.me/972501234567");
    expect(link.searchParams.get("text")).toBe(whatsappGreeting.ru);
    expect(whatsappGreeting.ru).toContain("Mesto");
  });
  it("uses the Hebrew greeting on a Hebrew page", () => {
    const link = new URL(whatsappContactUrl("+972501234567", "he"));
    expect(link.searchParams.get("text")).toBe(whatsappGreeting.he);
    expect(whatsappGreeting.he).toContain("Mesto");
  });
});
