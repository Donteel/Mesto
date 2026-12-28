import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { ArticleBody } from "../../src/features/articles/body";
import {
  articleList,
  articles,
  type Article,
} from "../../src/features/articles/content";

const client = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/public", () => ({ publicClient: () => client }));
vi.mock("@/features/local-pages/data", () => ({
  localPagePaths: async () => [],
}));
import sitemap from "../../src/app/sitemap";

const text = { title: "T", description: "D", body: "B" };
const sample = (slug: string, published: string): Article => ({
  slug,
  published,
  updated: published,
  ru: text,
  he: text,
});
const list = articles as Article[];
const saved = [...list];
afterEach(() => {
  list.splice(0, list.length, ...saved);
  vi.unstubAllEnvs();
});

async function articleUrls() {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://mesto.co.il");
  client.from.mockReturnValue({
    select: () => ({
      order: () => ({ range: async () => ({ error: null, data: [] }) }),
    }),
  });
  return (await sitemap())
    .map((entry) => entry.url)
    .filter((url) => url.includes("/articles"));
}

it("keeps the empty section out of the sitemap", async () => {
  list.splice(0);
  expect(await articleUrls()).toEqual([]);
});

it("lists the section and every article in both languages", async () => {
  list.splice(0, list.length, sample("vybor-mastera", "2026-12-27"));
  expect(await articleUrls()).toEqual([
    "https://mesto.co.il/ru/articles",
    "https://mesto.co.il/he/articles",
    "https://mesto.co.il/ru/articles/vybor-mastera",
    "https://mesto.co.il/he/articles/vybor-mastera",
  ]);
});

it("shows the newest article first", () => {
  list.splice(
    0,
    list.length,
    sample("old", "2026-12-01"),
    sample("new", "2026-12-20"),
  );
  expect(articleList().map((article) => article.slug)).toEqual(["new", "old"]);
});

it("draws headings, lists and links in the page's language", () => {
  const html = renderToStaticMarkup(
    createElement(ArticleBody, {
      locale: "he",
      text: "## Head\n\nSee [masters](/c/plumbing) or [home](/).\n\n- one\n- [two](https://example.com)",
    }),
  );
  expect(html).toContain(">Head</h2>");
  expect(html).toMatch(/href="\/he\/c\/plumbing"[^>]*>masters<\/a> or /);
  expect(html).toMatch(/href="\/he"[^>]*>home<\/a>\./);
  expect(html).toContain("<li>one</li>");
  expect(html).toMatch(/href="https:\/\/example\.com" target="_blank"/);
});

it("has no links to the articles anywhere else on the site", () => {
  const own = [
    join("src", "features", "articles"),
    join("src", "app", "[locale]", "articles"),
    join("src", "app", "sitemap.ts"),
  ];
  const linking = readdirSync("src", { recursive: true, encoding: "utf8" })
    .map((file) => join("src", file))
    .filter(
      (file) =>
        /\.tsx?$/.test(file) &&
        !own.some((path) => file.startsWith(path)) &&
        /\/articles\b/.test(readFileSync(file, "utf8")),
    );
  expect(linking).toEqual([]);
});
