import { describe, expect, it, vi } from "vitest";
import {
  profileShareUrl,
  shareProfile,
} from "../../src/features/profiles/sharing";

describe("profile sharing", () => {
  it("uses the public snapshot slug and language, never a dashboard URL", () => {
    expect(
      profileShareUrl("https://mesto-dev.com", "he", "daniel", false),
    ).toBe("https://mesto-dev.com/he/p/daniel");
    expect(
      profileShareUrl("https://mesto-dev.com", "ru", null, false),
    ).toBeNull();
    expect(
      profileShareUrl("https://mesto-dev.com", "ru", "daniel", true),
    ).toBeNull();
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
});
