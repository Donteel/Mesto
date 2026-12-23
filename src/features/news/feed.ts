import { cardText } from "@/features/questions/selection";
import { newsDocumentText, parseNewsDocument } from "./document";

/** A news card in the feed. */
export type FeedNews = {
  id: string;
  title: string;
  text: string;
  publishedAt: string;
  image: { id: string; width: number; height: number; alt: string } | null;
};

/**
 * Places for news among the posts of one page by date, both newest first.
 * News never opens the feed: a master's post goes first. Of several news
 * between the same two posts only the newest is shown, so they never pile up.
 */
export function placeNews<T extends { publishedAt: string }>(
  news: T[],
  posts: { publishedAt: string }[],
  firstPage: boolean,
) {
  const least = firstPage ? Math.min(1, posts.length) : 0;
  const places = new Map<number, T>();
  for (const item of news) {
    const at = Date.parse(item.publishedAt);
    const newer = posts.filter((post) => Date.parse(post.publishedAt) > at);
    const after = Math.max(least, newer.length);
    if (!places.has(after)) places.set(after, item);
  }
  return [...places].map(([after, item]) => ({ after, item }));
}

/** The opening of an article up to its first subheading, for the card. */
export function newsLead(document: unknown, body: string) {
  try {
    const parsed = parseNewsDocument(document);
    const end = parsed.content.findIndex((node) => node.type === "heading");
    const lead = end < 0 ? parsed.content : parsed.content.slice(0, end);
    const text = cardText(newsDocumentText({ ...parsed, content: lead }));
    if (text) return text;
  } catch {
    // Old news has no document, only text.
  }
  return cardText(body);
}

/** The first picture of an article; none when the document is damaged. */
export function newsCover(document: unknown): FeedNews["image"] {
  if (!document) return null;
  try {
    const node = parseNewsDocument(document).content.find(
      (item) => item.type === "newsImage",
    );
    return node
      ? {
          id: node.attrs!.assetId!,
          width: node.attrs!.width!,
          height: node.attrs!.height!,
          alt: node.attrs!.alt ?? "",
        }
      : null;
  } catch {
    return null;
  }
}
