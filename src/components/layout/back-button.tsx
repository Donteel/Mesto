"use client";

import { useEffect, useSyncExternalStore, type MouseEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { parentHref } from "./back-navigation";
import {
  previousPage,
  recordVisit,
  type Arrival,
  type BackTrail,
} from "./back-history";
import styles from "./site-header.module.css";

const labels = { ru: "Назад", he: "חזרה" };

// Pages visited in this tab, oldest first. Saved in sessionStorage so the
// trail survives pages that load in full (not through the client router).
// An iOS home-screen app restores the last page after a relaunch with an
// empty history but keeps sessionStorage, so the saved trail is only
// trusted while the browser history holds more than this page.
const storageKey = "mesto:back-trail";
let trail: BackTrail = [];
// How the next page change happens: the browser's back/forward fires
// popstate before the page changes; our own fallback replaces the page.
// The first page of a full load takes it from the navigation timing entry.
let nextArrival: Arrival | null = null;
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
const currentPrevious = () => previousPage(trail);
const noPrevious = () => null;

if (typeof window !== "undefined") {
  try {
    const saved: unknown = JSON.parse(
      sessionStorage.getItem(storageKey) ?? "[]",
    );
    if (
      history.length > 1 &&
      Array.isArray(saved) &&
      saved.every((entry) => typeof entry === "string" && entry.startsWith("/"))
    )
      trail = saved.slice(-50);
  } catch {
    trail = [];
  }
  const load = performance.getEntriesByType("navigation")[0] as
    PerformanceNavigationTiming | undefined;
  nextArrival =
    load?.type === "back_forward"
      ? "pop"
      : load?.type === "reload"
        ? "replace"
        : "push";
  window.addEventListener("popstate", () => {
    nextArrival = "pop";
  });
}

function saveTrail() {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(trail.slice(-50)));
  } catch {
    // Private mode or a full storage: the trail then lives in memory only.
  }
}

/**
 * App-style back arrow. It is shown only when the site runs as an installed
 * app, where the browser's own back button is missing (see the CSS).
 * It returns to the exact page the visitor came from, like the browser's
 * back button. Only when the app opened straight on this page (nothing to
 * go back to) does it lead to the page's logical parent instead.
 */
export function BackButton({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const router = useRouter();
  const previous = useSyncExternalStore(subscribe, currentPrevious, noPrevious);
  const parent = parentHref(locale, pathname, search);

  useEffect(() => {
    // The head script marks iOS home-screen apps; an error page re-renders
    // the document without it, so mark it again here.
    if ((navigator as Navigator & { standalone?: boolean }).standalone)
      document.documentElement.dataset.standalone = "1";
    const href = search ? `${pathname}?${search}` : pathname;
    trail = recordVisit(trail, href, nextArrival ?? "push");
    nextArrival = null;
    saveTrail();
    listeners.forEach((listener) => listener());
  }, [pathname, search]);

  const target = previous ?? parent;
  if (!target) return null;
  const fallbackTarget = target;

  function goBack(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0)
      return;
    event.preventDefault();
    if (previous) {
      const from = location.href;
      const fallback = previous;
      history.back();
      // If the history had nothing to go back to, open that page instead.
      window.setTimeout(() => {
        if (location.href !== from) return;
        nextArrival = "pop";
        router.replace(fallback);
      }, 400);
      return;
    }
    nextArrival = "replace";
    router.replace(fallbackTarget);
  }

  return (
    <Link
      href={target}
      replace
      onClick={goBack}
      aria-label={labels[locale]}
      className={styles.back}
      data-header-back
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M15 5l-7 7 7 7" />
      </svg>
    </Link>
  );
}
