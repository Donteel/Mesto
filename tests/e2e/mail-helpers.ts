import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { expect, type APIRequestContext } from "@playwright/test";

/** The link of the newest unseen letter in the local mailbox. */
export async function confirmationLink(
  request: APIRequestContext,
  email: string,
  seen: Set<string>,
) {
  let messageId: string | undefined;
  await expect
    .poll(
      async () => {
        const response = await request.get(
          "http://127.0.0.1:54324/api/v1/search",
          { params: { query: `to:${email}` } },
        );
        const data: { messages: { ID: string }[] } = await response.json();
        messageId = data.messages.find((message) => !seen.has(message.ID))?.ID;
        return Boolean(messageId);
      },
      { timeout: 20_000 },
    )
    .toBe(true);
  seen.add(messageId!);
  const response = await request.get(
    `http://127.0.0.1:54324/api/v1/message/${messageId}`,
  );
  const message: { HTML: string } = await response.json();
  const links = [...message.HTML.matchAll(/href="([^"]+)"/g)].map((match) =>
    match[1].replaceAll("&amp;", "&"),
  );
  const link = links.find((value) => value.includes("/auth/v1/verify?"));
  if (!link) throw new Error("Missing local verification link");
  const url = new URL(link);
  if (
    url.origin === "http://127.0.0.1:54321" &&
    url.pathname === "/auth/v1/verify"
  )
    return url.href;
  // A running preview rewrites Mailpit links. Verify only the exact active
  // preview origin, then keep this local suite on its loopback Auth endpoint.
  const state = await readFile(
    join(homedir(), ".cache", "mesto-preview", "preview-state.json"),
    "utf8",
  )
    .then((value) => JSON.parse(value))
    .catch(() => null);
  if (
    state?.active &&
    url.origin === state.origin &&
    url.protocol === "https:" &&
    url.hostname.endsWith(".trycloudflare.com") &&
    url.pathname === "/supabase/auth/v1/verify"
  )
    return "http://127.0.0.1:54321/auth/v1/verify" + url.search;
  throw new Error("Unexpected verification origin");
}
