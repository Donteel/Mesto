import { describe, expect, it } from "vitest";
import { newsCover, newsLead, placeNews } from "@/features/news/feed";

const on = (day: string) => ({
  id: day,
  publishedAt: `2026-12-${day}T09:00:00Z`,
});
const places = (news: string[], posts: string[], firstPage = true) =>
  placeNews(news.map(on), posts.map(on), firstPage).map(
    ({ after, item }) => `${item.id}@${after}`,
  );

describe("news in the feed", () => {
  it("stands between posts by date", () => {
    expect(places(["22", "15"], ["23", "20", "10"])).toEqual(["22@1", "15@2"]);
    expect(places(["05"], ["23", "20"])).toEqual(["05@2"]);
  });

  it("never opens the feed, however new it is", () => {
    expect(places(["24"], ["23", "20"])).toEqual(["24@1"]);
    expect(places(["19"], ["18", "17"], false)).toEqual(["19@0"]);
  });

  it("shows only the newest of several news in one place", () => {
    expect(places(["24", "22", "21", "15"], ["23", "20"])).toEqual([
      "24@1",
      "15@2",
    ]);
  });

  it("copes with no news and with no posts", () => {
    expect(places([], ["23"])).toEqual([]);
    expect(places(["22", "15"], [])).toEqual(["22@0"]);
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
