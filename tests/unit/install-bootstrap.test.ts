import { runInNewContext } from "node:vm";
import { expect, it } from "vitest";
import { installBootstrapSource } from "../../src/components/install/policy";

it.each([
  ["iPhone Safari", false, false, false, "ios"],
  ["Android Chrome", false, false, false, "android"],
  ["Desktop Chrome", false, false, false, ""],
  ["iPhone Safari", true, false, false, ""],
  ["iPhone Safari", false, true, false, ""],
  ["iPhone Safari", false, false, true, "ios"],
])(
  "reserves banner layout before hydration: %s",
  (ua, dismissed, standalone, blocked, expected) => {
    const dataset: Record<string, string> = {};
    runInNewContext(installBootstrapSource(), {
      document: { documentElement: { dataset } },
      navigator: { userAgent: ua, maxTouchPoints: 1, standalone },
      localStorage: {
        getItem: () => {
          if (blocked) throw Error("blocked");
          return dismissed ? String(Date.now() + 86400000) : null;
        },
      },
      matchMedia: (query: string) => ({ matches: query.includes("max-width") }),
    });
    expect(dataset.installPlatform).toBe(expected);
  },
);
