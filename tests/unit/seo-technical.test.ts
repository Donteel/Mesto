import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { NewsArticle } from "../../src/features/news/article";
import { questionListDescription } from "../../src/features/questions/messages";
import { SECTIONS } from "../../src/features/questions/schema";
import { avatarAlt, workPreviewAlt } from "../../src/features/seo/image-alt";
import {
  hiddenFromSearch,
  publicMetadata,
} from "../../src/features/seo/metadata";
import { teamPageStructuredData } from "../../src/features/seo/structured-data";

const picture = (alt: string) => ({
  version: 1,
  type: "doc",
  content: [
    {
      type: "newsImage",
      attrs: {
        assetId: "aebfe9a4-25b8-4cc3-99cd-31e6ba750f56",
        width: 1600,
        height: 900,
        caption: "",
        alt,
      },
    },
  ],
});
const html = (alt: string, locale: "ru" | "he") =>
  renderToStaticMarkup(
    createElement(NewsArticle, {
      document: picture(alt),
      title: "Mesto",
      locale,
    }),
  );

it("never leaves a news picture without a description", () => {
  expect(html("", "ru")).toContain('alt="Иллюстрация к новости: Mesto"');
  expect(html("", "he")).toContain('alt="תמונה לכתבה: Mesto"');
  expect(html("Каталог на телефоне", "ru")).toContain(
    'alt="Каталог на телефоне"',
  );
});

it("describes card pictures in the language of the page", () => {
  expect(avatarAlt("ru", "Anna")).toBe("Аватар: Anna");
  expect(avatarAlt("he", "Anna")).toBe("תמונת פרופיל: Anna");
  expect(workPreviewAlt("ru", "video", 2, "Anna")).toBe(
    "Видео работы 2 — Anna",
  );
  expect(workPreviewAlt("he", "image", 1, "Anna")).toBe("תמונת עבודה 1 — Anna");
});

it("gives a page closed to search no canonical or hreflang", () => {
  const hidden = hiddenFromSearch(
    publicMetadata("https://mesto.co.il", "ru", "", "Mesto", "Описание"),
  );
  expect(hidden.alternates).toBeUndefined();
  expect(hidden.robots).toEqual({ index: false, follow: true });
});

it("gives every section of questions its own description", () => {
  for (const locale of ["ru", "he"] as const) {
    const all = ["" as const, ...SECTIONS].map((section) =>
      questionListDescription(locale, section),
    );
    expect(new Set(all).size).toBe(all.length);
    for (const text of all) expect([...text].length).toBeLessThanOrEqual(170);
  }
});

it("does not name the previous domain in structured data", () => {
  const data = teamPageStructuredData("https://mesto.co.il", "ru", {
    path: "/about",
    name: "О Mesto",
    description: "Описание",
  });
  expect(JSON.stringify(data)).not.toContain("mesto-dev.com");
});
