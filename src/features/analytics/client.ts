"use client";
import type { BrowserEvent } from "./schema";

export function track(event: BrowserEvent) {
  if (
    typeof window === "undefined" ||
    navigator.doNotTrack === "1" ||
    (navigator as Navigator & { globalPrivacyControl?: boolean })
      .globalPrivacyControl
  )
    return;
  // Explicit payloads only: never inspect location, referrer, contact text or IDs.
  void fetch("/api/analytics", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(event),
    credentials: "omit",
    referrerPolicy: "no-referrer",
    keepalive: true,
    cache: "no-store",
  }).catch(() => {});
}

// Sends an event to the Google tag when it is loaded (see ./google-tag.tsx).
export function googleEvent(name: string, params: Record<string, string>) {
  const gtag = (window as Window & { gtag?: (...args: unknown[]) => void })
    .gtag;
  gtag?.("event", name, params);
}
