import { describe, expect, it } from "vitest";
import { newsCover, newsLead, placeNews } from "@/features/news/feed";

const now = new Date("2026-12-22T12:00:00Z");
const fresh = { id: "fresh", publishedAt: "2026-12-15T09:00:00Z" };
const old = { id: "old", publishedAt: "2026-11-17T00:00:00Z" };
const older = { id: "older", publishedAt: "2026-11-01T00:00:00Z" };
const places = (
  news: (typeof fresh)[],
  postCards: number,
  first: boolean,
  last: boolean,
) =>
  placeNews(news, { postCards, first, last }, now).map(
    ({ after, item }) => `${item.id}@${after}`,
  );

describe("news in the feed", () => {
  it("opens the feed with fresh news and ends it with an older one", () => {
    expect(places([fresh, old, older], 2, true, true)).toEqual([
      "fresh@0",
      "old@2",
    ]);
    expect(places([fresh, old, older], 10, true, false)).toEqual([
      "fresh@0",
      "old@5",
      "older@10",
    ]);
  });

  it("keeps older news and later pages off the top", () => {
    expect(places([old, older], 3, true, true)).toEqual(["old@3"]);
    expect(places([old, older], 3, true, false)).toEqual([]);
    expect(places([fresh, old], 5, false, false)).toEqual(["fresh@5"]);
  });

  it("copes with no news and with no posts", () => {
    expect(places([], 10, true, true)).toEqual([]);
    expect(places([fresh, old], 0, true, true)).toEqual(["fresh@0", "old@0"]);
  });

  it("shows the opening of the article up to a subheading", () => {
    const block = (type: string, text: string) => ({
      type,
      ...(type === "heading" ? { attrs: { level: 2 } } : {}),
      content: [{ type: "text", text }],
    });
    const article = (...content: unknown[]) => ({
      version: 1,
      type: "doc",
      content,
    });
    const intro = block("paragraph", "Вступление.");
    const heading = block("heading", "Каталог");
    expect(newsLead(article(intro, heading, intro), "весь текст")).toBe(
      "Вступление.",
    );
    expect(newsLead(article(heading, intro), "весь текст")).toBe("весь текст");
    expect(newsLead(null, "старая\nновость")).toBe("старая; новость");
  });

  it("takes the first picture and ignores a damaged document", () => {
    const assetId = "2ff993c8-ef12-491a-83ce-e54146b4ef0b";
    expect(
      newsCover({
        version: 1,
        type: "doc",
        content: [
          { type: "paragraph", content: [{ type: "text", text: "Текст" }] },
          {
            type: "newsImage",
            attrs: { assetId, width: 800, height: 600, caption: "", alt: "А" },
          },
        ],
      }),
    ).toEqual({ id: assetId, width: 800, height: 600, alt: "А" });
    expect(newsCover({ type: "doc" })).toBeNull();
    expect(newsCover(null)).toBeNull();
  });
});
