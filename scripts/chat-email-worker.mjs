// Runs in the private Compose network. No provider or database keys required.
import { setTimeout } from "node:timers/promises";

const endpoint =
  process.env.CHAT_EMAIL_WORKER_URL ??
  "http://app:3000/api/internal/chat-email";
const secret = process.env.CHAT_EMAIL_CRON_SECRET;
if (!secret || secret.length < 32)
  throw new Error("Chat email worker is not configured");
const target = new URL(endpoint);
if (
  !["app", "localhost", "127.0.0.1", "[::1]"].includes(target.hostname) ||
  target.username ||
  target.password
)
  throw new Error("Chat email worker requires a private app address");
let stopping = false;
const controller = new AbortController();
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () => {
    stopping = true;
    controller.abort();
  });
while (!stopping) {
  try {
    const response = await fetch(target, {
      method: "POST",
      headers: { Authorization: `Bearer ${secret}` },
      signal: AbortSignal.any([
        controller.signal,
        AbortSignal.timeout(120_000),
      ]),
      redirect: "error",
    });
    if (!response.ok)
      console.error("Chat email polling failed", { status: response.status });
    await response.body?.cancel();
  } catch {
    if (!stopping) console.error("Chat email polling unavailable");
  }
  if (!stopping)
    await setTimeout(30_000, undefined, { signal: controller.signal }).catch(
      () => {},
    );
}
