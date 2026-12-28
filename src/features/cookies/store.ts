"use client";

import { useSyncExternalStore } from "react";
import {
  COOKIE_CHOICE_KEY,
  parseAnswer,
  type CookieChoice,
  type CookieState,
} from "./choice";

const NECESSARY: CookieState = { choice: "necessary", at: 0 };
const listeners = new Set<() => void>();
let raw: string | null | undefined;
let answer: CookieState = null;

/** Do Not Track / Global Privacy Control already say no: nothing to ask. */
export function trackingRefused() {
  return (
    navigator.doNotTrack === "1" ||
    Boolean(
      (navigator as Navigator & { globalPrivacyControl?: boolean })
        .globalPrivacyControl,
    )
  );
}

export function readCookieState(): CookieState {
  if (trackingRefused()) return NECESSARY;
  let stored: string | null;
  try {
    stored = localStorage.getItem(COOKIE_CHOICE_KEY);
  } catch {
    // An answer could not be remembered: do not ask on every page.
    return NECESSARY;
  }
  if (stored !== raw) {
    raw = stored;
    answer = parseAnswer(stored);
  }
  return answer;
}

export function subscribeCookies(notify: () => void) {
  listeners.add(notify);
  window.addEventListener("storage", notify);
  return () => {
    listeners.delete(notify);
    window.removeEventListener("storage", notify);
  };
}

export function chooseCookies(choice: CookieChoice) {
  const value = `${choice}:${Date.now()}`;
  try {
    localStorage.setItem(COOKIE_CHOICE_KEY, value);
  } catch {
    // Storage is full or blocked; reads then fall back to "necessary".
  }
  listeners.forEach((notify) => notify());
}

/** undefined on the server and until hydration. */
export function useCookieState(): CookieState | undefined {
  return useSyncExternalStore<CookieState | undefined>(
    subscribeCookies,
    readCookieState,
    () => undefined,
  );
}
