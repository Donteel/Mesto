import { browserEventSchema } from "./schema";

export async function readAnalyticsRequest(request: Request, origin: string) {
  if (
    request.headers.get("origin") !== origin ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return null;
  if (
    request.headers.get("content-type")?.split(";")[0].trim() !==
    "application/json"
  )
    return null;
  if (
    /bot|crawler|spider|facebookexternalhit|whatsapp/i.test(
      request.headers.get("user-agent") ?? "",
    )
  )
    return null;
  if (!request.body) return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 4096) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(length);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    const parsed = browserEventSchema.safeParse(
      JSON.parse(new TextDecoder().decode(bytes)),
    );
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

// Bounded process-local protection; keys are ephemeral salted hashes, never stored events.
export function createAnalyticsLimiter() {
  const entries = new Map<string, { expires: number; count: number }>();
  return (key: string, now = Date.now()) => {
    const previous = entries.get(key);
    if (previous && previous.expires > now) return ++previous.count <= 120;
    for (const [id, entry] of entries)
      if (entry.expires <= now) entries.delete(id);
    if (entries.size >= 10000) return false;
    entries.set(key, { expires: now + 60000, count: 1 });
    return true;
  };
}
