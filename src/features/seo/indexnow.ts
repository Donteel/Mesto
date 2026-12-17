import "server-only";
import { siteOrigin } from "@/lib/site";

/**
 * IndexNow (Bing, Yandex, Seznam, Naver...): tells search engines right away
 * that a page changed. Bing feeds ChatGPT search and Copilot, so new master
 * pages reach AI answers sooner. The key is public by design: search engines
 * read it back from /<key>.txt (public/) to confirm the site owns the ping.
 */
export const INDEXNOW_KEY = "9412ad0f5085f302f87d627125d45d75";

const ENDPOINT = "https://api.indexnow.org/indexnow";

/** Only the real public site pings, never local or test builds. */
function liveOrigin() {
  const origin = siteOrigin();
  const host = new URL(origin).hostname;
  if (!origin.startsWith("https://")) return null;
  if (
    host === "localhost" ||
    host.endsWith(".invalid") ||
    /^[\d.]+$/.test(host)
  )
    return null;
  return origin;
}

/** Best effort: never throws, gives up after a few seconds. */
export async function submitToIndexNow(paths: string[]) {
  const origin = liveOrigin();
  if (!origin || !paths.length) return;
  try {
    await fetch(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host: new URL(origin).host,
        key: INDEXNOW_KEY,
        keyLocation: `${origin}/${INDEXNOW_KEY}.txt`,
        urlList: paths.map((path) => `${origin}${path}`),
      }),
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
  } catch {
    // Search engines also read the sitemap; a missed ping only delays them.
  }
}
