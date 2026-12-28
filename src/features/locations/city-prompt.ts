import type { CookieState } from "@/features/cookies/choice";

// A new visitor gets one question at a time: first the cookie notice, and only
// some time after the answer the location request and "is this your city?".
export const AFTER_COOKIES_MS = 20_000;
export const AFTER_PAGE_OPEN_MS = 5_000;
export const BUSY_RETRY_MS = 5_000;

/** Milliseconds to wait, or null while the cookie notice is unanswered. */
export function cityPromptDelay(state: CookieState | undefined, now: number) {
  if (!state) return null;
  // A clock moved back must not postpone the question for days.
  const left = Math.min(state.at + AFTER_COOKIES_MS - now, AFTER_COOKIES_MS);
  return Math.max(left, AFTER_PAGE_OPEN_MS);
}

/** Typing or answering another window: do not interrupt. */
export function visitorBusy() {
  if (document.visibilityState === "hidden") return true;
  if (
    document.querySelector(
      'dialog[open], [role="dialog"], [role="alertdialog"], [aria-modal="true"]',
    )
  )
    return true;
  const active = document.activeElement;
  return (
    active instanceof HTMLElement &&
    (active.isContentEditable ||
      active.matches("input, textarea, select, iframe"))
  );
}
