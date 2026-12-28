import { describe, expect, it } from "vitest";
import { googleCookies } from "../../src/features/analytics/google-tag";
import { parseAnswer } from "../../src/features/cookies/choice";
import {
  AFTER_COOKIES_MS,
  AFTER_PAGE_OPEN_MS,
  cityPromptDelay,
} from "../../src/features/locations/city-prompt";

describe("cookie notice", () => {
  it("reads only answers it wrote", () => {
    expect(parseAnswer("all:1700000000000")).toEqual({
      choice: "all",
      at: 1700000000000,
    });
    expect(parseAnswer("necessary:0")).toEqual({ choice: "necessary", at: 0 });
    for (const value of [null, "", "all", "yes:1", "all:x", "all:1:2"])
      expect(parseAnswer(value)).toBeNull();
  });
  it("removes Google's cookies and nothing else", () => {
    expect(
      googleCookies(
        "_ga=GA1.1.1; mesto-locale=ru; _ga_30Q75LCQWS=GS1; _gcl_au=1; mesto_banners_closed=_ga",
      ),
    ).toEqual(["_ga", "_ga_30Q75LCQWS", "_gcl_au"]);
  });
});

describe("city question after the cookie notice", () => {
  const now = 1_800_000_000_000;
  it("is not asked before the notice is answered", () => {
    expect(cityPromptDelay(null, now)).toBeNull();
    expect(cityPromptDelay(undefined, now)).toBeNull();
  });
  it("comes some time after the answer, also across page loads", () => {
    const at = (ago: number) =>
      cityPromptDelay({ choice: "all", at: now - ago }, now);
    expect(at(0)).toBe(AFTER_COOKIES_MS);
    expect(at(8_000)).toBe(AFTER_COOKIES_MS - 8_000);
    expect(at(86_400_000)).toBe(AFTER_PAGE_OPEN_MS);
    expect(at(-86_400_000)).toBe(AFTER_COOKIES_MS);
  });
});
