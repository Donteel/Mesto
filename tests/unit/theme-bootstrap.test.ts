import { runInNewContext } from "node:vm";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ThemeScript } from "../../src/components/layout/theme-script";

function bootstrap(saved: Record<string, string> = {}, blocked = false) {
  const dataset: Record<string, string> = {};
  const source = renderToStaticMarkup(createElement(ThemeScript))
    .replace(/^<script>/, "")
    .replace(/<\/script>$/, "");
  runInNewContext(source, {
    document: { documentElement: { dataset } },
    navigator: { userAgent: "Desktop Chrome", maxTouchPoints: 0 },
    localStorage: {
      getItem: (key: string) => {
        if (blocked) throw Error("blocked");
        return saved[key] ?? null;
      },
    },
    matchMedia: (query: string) => ({
      matches: query === "(prefers-color-scheme: dark)",
    }),
  });
  return dataset;
}

describe("site appearance before first paint", () => {
  it("uses the standard light sage appearance even on a dark system", () => {
    expect(bootstrap()).toMatchObject({ theme: "light", palette: "tea" });
  });
  it("falls back to the site standard for invalid preferences", () => {
    expect(
      bootstrap({ "mesto-theme": "invalid", "mesto-palette": "invalid" }),
    ).toMatchObject({ theme: "light", palette: "tea" });
  });
  it("uses the site standard when storage is blocked", () => {
    expect(bootstrap({}, true)).toMatchObject({
      theme: "light",
      palette: "tea",
    });
  });
  it("honors an existing manual theme and palette", () => {
    expect(
      bootstrap({ "mesto-theme": "dark", "mesto-palette": "lavender" }),
    ).toMatchObject({ theme: "dark", palette: "lavender" });
  });
});
