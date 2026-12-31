// Read-only SEO check of public pages, read the way AI robots do (HTML only, no
// JavaScript): status, <h1>, <main>, robots, canonical, hreflang, title and
// description length, valid JSON-LD, page content in place.
// Usage: node scripts/seo-audit.mjs [origin]   (default https://mesto.co.il)
// Sends only GET requests; safe against production.
const origin = (process.argv[2] ?? "https://mesto.co.il").replace(/\/$/, "");

const sitemap = await (await fetch(`${origin}/sitemap.xml`)).text();
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const missing = [
  `${origin}/ru/p/this-page-does-not-exist`,
  `${origin}/ru/c/this-category-does-not-exist`,
  `${origin}/ru/no-such-page`,
];

const pick = (html, re) => html.match(re)?.[1] ?? "";
const decode = (text) =>
  text
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&amp;/g, "&");
let problems = 0;
const report = (url, issues) => {
  if (!issues.length) return;
  problems += issues.length;
  console.log(`✗ ${url}\n  - ${issues.join("\n  - ")}`);
};

// A crawler's name, so that pages are sent the way search robots get them.
const headers = {
  "User-Agent": "Mozilla/5.0 (compatible; OAI-SearchBot/1.0; seo-audit)",
};
const titles = new Map();

for (const url of urls) {
  const response = await fetch(url, { redirect: "manual", headers });
  const html = await response.text();
  const issues = [];
  if (response.status !== 200) issues.push(`status ${response.status}`);
  const h1 = (html.match(/<h1[\s>]/g) ?? []).length;
  if (h1 !== 1) issues.push(`${h1} <h1> in server HTML`);
  if ((html.match(/<main[\s>]/g) ?? []).length !== 1)
    issues.push("not exactly one <main>");
  const main = html.match(/<main[\s>][\s\S]*?<\/main>/)?.[0] ?? "";
  if (main.includes("<!--$?-->"))
    issues.push("part of the page is outside <main> until JavaScript runs");
  const jsonLd = [
    ...html.matchAll(
      /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g,
    ),
  ];
  if (!jsonLd.length) issues.push("no JSON-LD");
  for (const [, data] of jsonLd)
    try {
      JSON.parse(data);
    } catch {
      issues.push("broken JSON-LD");
    }
  const robots = pick(html, /<meta name="robots" content="([^"]*)"/);
  if (/noindex/.test(robots)) issues.push(`robots: ${robots}`);
  const header = response.headers.get("x-robots-tag") ?? "";
  if (/noindex/.test(header)) issues.push(`X-Robots-Tag: ${header}`);
  const canonical = pick(html, /<link rel="canonical" href="([^"]*)"/);
  if (decode(canonical) !== url) issues.push(`canonical ${canonical}`);
  // A master's post lives in one language only.
  const post = /\/p\/[^/]+\/posts\//.test(url);
  for (const lang of post ? [] : ["ru", "he", "x-default"])
    if (!html.includes(`hrefLang="${lang}"`))
      issues.push(`no hreflang ${lang}`);
  const title = decode(pick(html, /<title>([^<]*)<\/title>/));
  if (!title || title === "Mesto") issues.push(`title "${title}"`);
  if (titles.has(title)) issues.push(`same title as ${titles.get(title)}`);
  titles.set(title, url);
  const description = decode(
    pick(html, /<meta name="description" content="([^"]*)"/),
  );
  const length = [...description].length;
  if (length < 70 || length > 170)
    issues.push(`description ${length} chars: ${description}`);
  // Same rule as the profile text: a few words in the other script (a
  // quoted term, a business name) are fine, whole sentences are not.
  const lang = new URL(url).pathname.split("/")[1];
  const own = (
    description.match(
      lang === "he" ? /\p{Script=Hebrew}/gu : /\p{Script=Cyrillic}/gu,
    ) ?? []
  ).length;
  const other = (
    description.match(
      lang === "he" ? /\p{Script=Cyrillic}/gu : /\p{Script=Hebrew}/gu,
    ) ?? []
  ).length;
  if (other > own * 0.25) issues.push("description mixes languages");
  if (!html.includes('og:image" content="')) issues.push("no og:image");
  if (/\/news\/[^/]+$/.test(url) && /<figure><img[^>]*alt=""/.test(html))
    issues.push("news picture without a description");
  const noAlt = (html.match(/<img\b[^>]*>/g) ?? []).filter(
    (tag) => !/\salt=/.test(tag),
  ).length;
  if (noAlt) issues.push(`${noAlt} <img> without alt`);
  report(url, issues);
}
for (const url of missing) {
  const response = await fetch(url, { redirect: "manual" });
  if (response.status !== 404)
    report(url, [`status ${response.status}, expected 404`]);
}
console.log(`${urls.length} sitemap pages checked, ${problems} problem(s).`);
process.exitCode = problems ? 1 : 0;
