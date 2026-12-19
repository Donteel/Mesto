// Runs in the private Compose network. No provider or database keys required.
import { setTimeout } from "node:timers/promises";

const endpoint =
  process.env.CHAT_EMAIL_WORKER_URL ??
  "http://app:3000/api/internal/chat-email";
const secret = process.env.CHAT_EMAIL_CRON_SECRET;
if (!secret || secret.length < 32)
  throw new Error("Chat email worker is not configured");
const ownerEndpoint =
  process.env.OWNER_ALERTS_WORKER_URL ??
  new URL("/api/internal/owner-alerts", endpoint).href;
const privateTarget = (value) => {
  const url = new URL(value);
  if (
    !["app", "localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
    url.username ||
    url.password
  )
    throw new Error("Chat email worker requires a private app address");
  return url;
};
const reminderEndpoint =
  process.env.PROFILE_REMINDERS_WORKER_URL ??
  new URL("/api/internal/profile-reminders", endpoint).href;
const weeklyEndpoint =
  process.env.WEEKLY_REPORTS_WORKER_URL ??
  new URL("/api/internal/weekly-reports", endpoint).href;
const target = privateTarget(endpoint);
const ownerTarget = privateTarget(ownerEndpoint);
const reminderTarget = privateTarget(reminderEndpoint);
const weeklyTarget = privateTarget(weeklyEndpoint);
async function poll(url, label) {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${secret}` },
      signal: AbortSignal.any([
        controller.signal,
        AbortSignal.timeout(120_000),
      ]),
      redirect: "error",
    });
    if (!response.ok)
      console.error(`${label} polling failed`, { status: response.status });
    await response.body?.cancel();
  } catch {
    if (!stopping) console.error(`${label} polling unavailable`);
  }
}
let stopping = false;
const controller = new AbortController();
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () => {
    stopping = true;
    controller.abort();
  });
while (!stopping) {
  await poll(target, "Chat email");
  // Owner Telegram alerts share this loop; the app skips them when unconfigured.
  if (!stopping) await poll(ownerTarget, "Owner alerts");
  // Unpublished-page reminders: the app sends nothing unless enabled.
  if (!stopping) await poll(reminderTarget, "Profile reminders");
  // Weekly master reports: the app sends nothing unless enabled.
  if (!stopping) await poll(weeklyTarget, "Weekly reports");
  if (!stopping)
    await setTimeout(30_000, undefined, { signal: controller.signal }).catch(
      () => {},
    );
}
