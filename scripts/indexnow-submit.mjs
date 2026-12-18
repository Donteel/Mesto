#!/usr/bin/env node
// Sends the live sitemap's pages to IndexNow (Bing, Yandex and others).
//   node scripts/indexnow-submit.mjs [origin] [--all | --days=N]
// Default: only pages whose <lastmod> is within the last 2 days.
// --all: every page in the sitemap (use once after the key file goes live).
// Read-only for the site: one GET of /sitemap.xml and the key file.
const args = process.argv.slice(2);
const origin = (
  args.find((a) => a.startsWith("http")) ?? "https://mesto-dev.com"
).replace(/\/$/, "");
const all = args.includes("--all");
const days = Number(args.find((a) => a.startsWith("--days="))?.slice(7) ?? 2);

const source = await import("node:fs").then((fs) =>
  fs.readFileSync(
    new URL("../src/features/seo/indexnow.ts", import.meta.url),
    "utf8",
  ),
);
const key = source.match(/INDEXNOW_KEY = "([0-9a-f]+)"/)?.[1];
if (!key)
  throw new Error("IndexNow key not found in src/features/seo/indexnow.ts");

const keyFile = await fetch(`${origin}/${key}.txt`);
if (!keyFile.ok || (await keyFile.text()).trim() !== key) {
  console.log(`Key file ${origin}/${key}.txt is not live yet; nothing sent.`);
  process.exit(0);
}

const xml = await (await fetch(`${origin}/sitemap.xml`)).text();
const since = Date.now() - days * 86400_000;
const urls = [];
for (const [, block] of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
  const loc = block.match(/<loc>([^<]+)<\/loc>/)?.[1];
  const lastmod = block.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1];
  if (!loc) continue;
  if (all || (lastmod && Date.parse(lastmod) >= since)) urls.push(loc);
}
if (!urls.length) {
  console.log("No changed pages to send.");
  process.exit(0);
}
const response = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "content-type": "application/json; charset=utf-8" },
  body: JSON.stringify({
    host: new URL(origin).host,
    key,
    keyLocation: `${origin}/${key}.txt`,
    urlList: urls.slice(0, 10000),
  }),
});
console.log(`IndexNow: sent ${urls.length} pages, answer ${response.status}`);
if (response.status >= 400 && response.status !== 429) process.exit(1);
