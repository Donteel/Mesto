"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { Locale } from "@/i18n/config";
import styles from "./navigation-progress.module.css";

const labels = { ru: "Загружаем страницу…", he: "טוענים את הדף…" };

// A quick (prefetched) page change finishes before this, so nothing flashes.
const SHOW_DELAY = 150;
// If a page never arrives (offline, a link that only looked internal), stop.
const GIVE_UP_AFTER = 8_000;

type Listener = (busy: boolean) => void;
const listeners = new Set<Listener>();

/** Show the loader for a page change started from code (router.push). */
export function startNavigationProgress() {
  for (const listener of listeners) listener(true);
}

function stopNavigationProgress() {
  for (const listener of listeners) listener(false);
}

function pageKey(url: URL | Location) {
  return url.pathname + url.search;
}

// Next.js writes the address bar when a page change is committed, also when
// it lands on the page it started from (a redirect back, a failed load).
// Treat every history write as "the page change is over".
let historyPatched = false;
function stopOnHistoryWrites() {
  if (historyPatched) return;
  historyPatched = true;
  for (const name of ["pushState", "replaceState"] as const) {
    const original = history[name];
    history[name] = function (...args: Parameters<History["pushState"]>) {
      const result = original.apply(this, args);
      window.setTimeout(stopNavigationProgress);
      return result;
    };
  }
}

/** The address an anchor click will open in this tab, or null if none. */
function internalTarget(event: MouseEvent): URL | null {
  if (event.button !== 0) return null;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
    return null;
  const anchor = (event.target as Element | null)?.closest?.("a[href]");
  if (!(anchor instanceof HTMLAnchorElement)) return null;
  if (anchor.hasAttribute("download") || anchor.dataset.noProgress != null)
    return null;
  if (anchor.target && anchor.target !== "_self") return null;
  const url = new URL(anchor.href, location.href);
  if (url.origin !== location.origin) return null;
  // Same page (or only a #section on it): nothing loads.
  if (pageKey(url) === pageKey(new URL(location.href))) return null;
  // Files and API routes are downloads, not pages.
  if (url.pathname.startsWith("/api/")) return null;
  return url;
}

/**
 * The Mesto "M" in a round badge that turns in accelerating half-turns while
 * the next page is on its way, plus a thin bar along the top edge. Shown only
 * when a page change takes longer than a moment.
 */
export function NavigationProgress({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);
  // The page on screen; "back" within it (settings #sections) loads nothing.
  const shown = useRef("");

  useEffect(() => {
    stopOnHistoryWrites();
    const listener: Listener = (next) => {
      setBusy(next);
      if (!next) setVisible(false);
    };
    listeners.add(listener);
    const onClick = (event: MouseEvent) => {
      if (internalTarget(event)) setBusy(true);
    };
    const onSubmit = (event: SubmitEvent) => {
      const form = event.target;
      if (!(form instanceof HTMLFormElement)) return;
      // Only plain GET forms (search, filters) open a new page; other forms
      // show their own "saving" state.
      if (form.method.toLowerCase() !== "get") return;
      if (form.target && form.target !== "_self") return;
      // Let the form's own handlers cancel it (for example the home filter).
      window.setTimeout(() => {
        if (!event.defaultPrevented) setBusy(true);
      });
    };
    const onPopState = () => {
      if (pageKey(location) !== shown.current) setBusy(true);
    };
    // Capture phase: Next's <Link> cancels the click in its own handler.
    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit);
    window.addEventListener("popstate", onPopState);
    // Leaving to a full page load (or bfcache restore) resets the state.
    const onPageShow = () => listener(false);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      listeners.delete(listener);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", onSubmit);
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

  // The new page is on screen.
  useEffect(() => {
    shown.current = pageKey(location);
    stopNavigationProgress();
  }, [pathname, search]);

  useEffect(() => {
    if (!busy) return;
    const show = window.setTimeout(() => setVisible(true), SHOW_DELAY);
    const giveUp = window.setTimeout(stopNavigationProgress, GIVE_UP_AFTER);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(giveUp);
    };
  }, [busy]);

  return (
    // The live region exists only while loading, so a page's own status
    // message stays the first one the rest of the time.
    <div className={styles.root}>
      {busy && visible ? (
        <>
          <span role="status" className="sr-only">
            {labels[locale]}
          </span>
          <span className={styles.bar} aria-hidden="true" />
          <span className={styles.badge} aria-hidden="true">
            <svg className={styles.mark} viewBox="0 0 96 64">
              <path
                fill="currentColor"
                d="M49 8a29 29 0 0 1 45 24v27a1 1 0 0 1-1 1H77a1 1 0 0 1-1-1V32a11 11 0 0 0-16-9A33 33 0 0 0 49 8Z"
              />
              <path
                fill="currentColor"
                d="M2 59V31a29 29 0 0 1 58 0v28a1 1 0 0 1-1 1H43a1 1 0 0 1-1-1V31a11 11 0 0 0-22 0v28a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1Z"
              />
            </svg>
          </span>
        </>
      ) : null}
    </div>
  );
}
