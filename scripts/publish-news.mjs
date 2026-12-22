#!/usr/bin/env node
// Publishes one post of «Команда Mesto»: node scripts/publish-news.mjs <folder>
// The folder holds post.json, ru.jpg and he.jpg (docs/news.md). Runs inside
// .github/workflows/publish-news.yml, which gives it a short-lived identity.
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const folder = process.argv[2];
const origin = "https://mesto-dev.com";
const endpoint = `${origin}/api/internal/news`;
const requestUrl = process.env.ACTIONS_ID_TOKEN_REQUEST_URL;
const requestToken = process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
if (!folder || !requestUrl || !requestToken)
  throw new Error("Run this from the publish-news workflow");

const post = JSON.parse(await readFile(join(folder, "post.json"), "utf8"));
for (const locale of ["ru", "he"])
  post[locale].image.jpeg = (
    await readFile(join(folder, `${locale}.jpg`))
  ).toString("base64");
const body = JSON.stringify(post);

async function identity() {
  const response = await fetch(
    `${requestUrl}&audience=${encodeURIComponent(endpoint)}`,
    { headers: { Authorization: `Bearer ${requestToken}` } },
  );
  if (!response.ok) throw new Error(`No identity token: ${response.status}`);
  return (await response.json()).value;
}

// The hosting network often drops connections. Repeating is safe: the site
// ignores a post id it already has.
const attempts = 8;
for (let attempt = 1; ; attempt++) {
  let reason;
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${await identity()}`,
        "Content-Type": "application/json",
      },
      body,
      signal: AbortSignal.timeout(90_000),
    });
    const reply = await response.text();
    if (response.ok) {
      console.log(reply);
      console.log(`${origin}/ru/news/${post.id}`);
      break;
    }
    reason = `${response.status} ${reply.slice(0, 500)}`;
    if (response.status < 500 && response.status !== 429) {
      console.error(`Refused: ${reason}`);
      process.exit(1);
    }
  } catch (error) {
    reason = error.cause?.code ?? error.message;
  }
  console.log(`Attempt ${attempt} of ${attempts} failed: ${reason}`);
  if (attempt === attempts) process.exit(1);
  await new Promise((resolve) => setTimeout(resolve, attempt * 5000));
}
