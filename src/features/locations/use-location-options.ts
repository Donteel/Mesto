"use client";
import { useEffect, useState } from "react";
import type { Locale } from "@/i18n/config";
import type { LocationOption } from "./schema";

const loaded = new Map<Locale, Promise<LocationOption[]>>();

/** Fetches the full city list once per language and shares it. */
export function loadLocationOptions(locale: Locale) {
  let request = loaded.get(locale);
  if (!request) {
    request = fetch(`/api/locations/${locale}`)
      .then((response) => {
        if (!response.ok) throw new Error("Cities unavailable");
        return response.json() as Promise<LocationOption[]>;
      })
      .catch((error) => {
        loaded.delete(locale);
        throw error;
      });
    loaded.set(locale, request);
  }
  return request;
}

/**
 * Starts with the options the page sent (usually just the chosen city) and
 * swaps in the full list once it has loaded.
 */
export function useLocationOptions(
  locale: Locale,
  initial: LocationOption[],
  /** Load at once (a picker on screen) rather than when the browser is idle. */
  eager = false,
): LocationOption[] {
  const [full, setFull] = useState<{
    locale: Locale;
    options: LocationOption[];
  } | null>(null);
  useEffect(() => {
    let active = true;
    const start = () =>
      void loadLocationOptions(locale)
        .then((options) => {
          if (active) setFull({ locale, options });
        })
        .catch(() => {});
    if (eager) {
      start();
      return () => {
        active = false;
      };
    }
    // Safari has no requestIdleCallback.
    const hasIdle = "requestIdleCallback" in window;
    const idle = hasIdle
      ? window.requestIdleCallback(start, { timeout: 2000 })
      : window.setTimeout(start, 300);
    return () => {
      active = false;
      if (hasIdle) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
    };
  }, [locale, eager]);
  return full?.locale === locale ? full.options : initial;
}
