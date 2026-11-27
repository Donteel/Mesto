import { describe, expect, it, vi } from "vitest";
import {
  profileShareUrl,
  shareProfile,
  sharingBrowser,
  whatsappShareUrl,
} from "../../src/features/profiles/sharing";

describe("profile sharing", () => {
  it("encodes the profile name and exact localized URL for WhatsApp", () => {
    const link = new URL(
      whatsappShareUrl("https://mesto-dev.com/he/p/anna", "Анна & אנה"),
    );
    expect(link.origin + link.pathname).toBe("https://wa.me/");
    expect(link.searchParams.get("text")).toBe(
      "Анна & אנה | Mesto\nhttps://mesto-dev.com/he/p/anna",
    );
  });
  it("uses a language-neutral public snapshot URL, never a dashboard URL", () => {
    expect(profileShareUrl("https://mesto-dev.com", "daniel", false)).toBe(
      "https://mesto-dev.com/p/daniel",
    );
    expect(profileShareUrl("https://mesto-dev.com", null, false)).toBeNull();
    expect(profileShareUrl("https://mesto-dev.com", "daniel", true)).toBeNull();
  });
  it("shares a direct profile link through the native share sheet", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn();
    expect(
      await shareProfile("https://mesto-dev.com/ru/p/daniel", "Daniel", {
        share,
        clipboard: { writeText },
      }),
    ).toBe("shared");
    expect(share).toHaveBeenCalledWith({
      title: "Daniel | Mesto",
      url: "https://mesto-dev.com/ru/p/daniel",
    });
    expect(writeText).not.toHaveBeenCalled();
  });
  it("copies when sharing is unavailable or fails, but leaves cancellation alone", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    expect(
      await shareProfile("https://mesto-dev.com/ru/p/daniel", "Daniel", {
        clipboard: { writeText },
      }),
    ).toBe("copied");
    expect(writeText).toHaveBeenCalledWith("https://mesto-dev.com/ru/p/daniel");
    writeText.mockClear();
    expect(
      await shareProfile("url", "Daniel", {
        share: vi.fn().mockRejectedValue({ name: "AbortError" }),
        clipboard: { writeText },
      }),
    ).toBe("cancelled");
    expect(writeText).not.toHaveBeenCalled();
    expect(
      await shareProfile("url", "Daniel", {
        share: vi.fn().mockRejectedValue(new Error("denied")),
        clipboard: { writeText },
      }),
    ).toBe("copied");
  });
  it("offers manual copying instead of reporting success on clipboard denial", async () => {
    expect(await shareProfile("url", "Daniel", {})).toBe("manual");
    expect(
      await shareProfile("url", "Daniel", {
        clipboard: {
          writeText: vi.fn().mockRejectedValue(new Error("denied")),
        },
      }),
    ).toBe("manual");
  });
  it("copies straight away on a computer with a mouse, shares on touch screens", () => {
    const clipboard = { writeText: vi.fn() };
    const share = vi.fn();
    vi.stubGlobal("navigator", { share, clipboard });
    try {
      for (const [desktop, expected] of [
        [true, { clipboard }],
        [false, { share, clipboard }],
      ] as const) {
        vi.stubGlobal("window", {
          matchMedia: () => ({ matches: desktop }),
        });
        expect(sharingBrowser()).toEqual(expected);
        expect(sharingBrowser(true)).toEqual({ clipboard });
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
