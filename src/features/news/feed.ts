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

/** Most news cards one page of the feed can take: on top and two between posts. */
export const FEED_NEWS_PAGE = 3;
const EVERY = 5;
const FRESH = 14 * 86_400_000;

/**
 * Places for news, newest first: news of the last 14 days opens the feed, the
 * rest go one after every five post cards. The last page always shows one more.
 */
export function placeNews<T extends { publishedAt: string }>(
  news: T[],
  page: { postCards: number; first: boolean; last: boolean },
  now = new Date(),
) {
  const slots: number[] = [];
  if (
    page.first &&
    news[0] &&
    now.getTime() - Date.parse(news[0].publishedAt) < FRESH
  )
    slots.push(0);
  const top = slots.length;
  for (let after = EVERY; after <= page.postCards; after += EVERY)
    slots.push(after);
  if (page.last && slots.length === top) slots.push(page.postCards);
  return news
    .slice(0, slots.length)
    .map((item, index) => ({ after: slots[index], item }));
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
