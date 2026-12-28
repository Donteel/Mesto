/** Find pages for search results and answers, or open one a person asked about. */
export const searchCrawlers = [
  "Googlebot",
  "Bingbot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "PerplexityBot",
  "Perplexity-User",
  "Claude-SearchBot",
  "Claude-User",
  "Applebot",
  "DuckDuckBot",
  "YandexBot",
] as const;

/** Collect pages that may be used to train models. */
export const trainingCrawlers = [
  "GPTBot",
  "ClaudeBot",
  "Google-Extended",
  "Applebot-Extended",
  "Meta-ExternalAgent",
  "CCBot",
] as const;

const names = new RegExp(
  [...searchCrawlers, ...trainingCrawlers].join("|"),
  "i",
);

/**
 * True for a robot that reads the page's HTML. It only decides how the same
 * page is sent (in one piece instead of streamed); never show it other content
 * and never use it for access: anyone can send this header.
 */
export const isCrawler = (userAgent: string | null) =>
  userAgent !== null && names.test(userAgent);
