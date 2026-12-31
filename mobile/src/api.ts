import { Platform } from "react-native";
import { SITE, siteCookie, type Client, type SiteConfig } from "./site";

export type Upload = { uri: string; name: string; type: string };
type Answer = { status: number; data: Record<string, unknown> };

/** Why the site refused, by the name of its answer: "conflict", "busy"… */
export class ApiError extends Error {
  constructor(readonly code: string) {
    super(`The site refused: ${code}`);
  }
}

function send(
  method: string,
  path: string,
  cookie: string,
  body: FormData | string,
  onProgress?: (share: number) => void,
): Promise<Answer> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open(method, `${SITE}${path}`);
    // The phone's own cookies stay out of it: the pass goes in by hand.
    request.withCredentials = false;
    request.timeout = 150_000;
    if (Platform.OS !== "web") {
      request.setRequestHeader("Origin", new URL(SITE).origin);
      request.setRequestHeader("Cookie", cookie);
    }
    if (typeof body === "string")
      request.setRequestHeader("Content-Type", "application/json");
    if (onProgress)
      request.upload.onprogress = (event) => {
        if (event.lengthComputable) onProgress(event.loaded / event.total);
      };
    request.onload = () => {
      let data: Record<string, unknown> = {};
      try {
        data = JSON.parse(request.responseText);
      } catch {
        // Not an answer of ours: the status tells enough.
      }
      resolve({ status: request.status, data });
    };
    request.onerror = request.ontimeout = () =>
      reject(new ApiError("unavailable"));
    request.send(body);
  });
}

/**
 * Asks the site to do what the database alone cannot: photos, products,
 * the end of an account. The same addresses the site's own pages use.
 */
export async function askSite(
  { client, config }: { client: Client; config: SiteConfig },
  path: string,
  fields: Record<string, string | Upload | undefined>,
  options: {
    method?: "POST" | "PATCH";
    json?: Record<string, unknown>;
    onProgress?: (share: number) => void;
  } = {},
) {
  // Renews the pass first when it is about to end.
  const { data } = await client.auth.getSession();
  if (!data.session) throw new ApiError("unauthorized");
  const cookie = siteCookie(config, data.session);
  const body = () => {
    if (options.json) return JSON.stringify(options.json);
    const form = new FormData();
    for (const [key, value] of Object.entries(fields))
      if (value !== undefined) form.append(key, value as unknown as string);
    return form;
  };
  const method = options.method ?? "POST";
  let answer = await send(method, path, cookie, body(), options.onProgress);
  // One photo is worked on at a time; somebody else's may be first.
  for (let retry = 0; answer.status === 429 && retry < 4; retry += 1) {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    answer = await send(method, path, cookie, body(), options.onProgress);
  }
  if (answer.status < 200 || answer.status >= 300)
    throw new ApiError(
      typeof answer.data.error === "string" ? answer.data.error : "unavailable",
    );
  return answer.data;
}
