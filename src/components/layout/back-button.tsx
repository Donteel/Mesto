"use client";

import { useEffect, type MouseEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { parentHref, samePage } from "./back-navigation";
import styles from "./site-header.module.css";

const labels = { ru: "Назад", he: "חזרה" };

// Pages visited in this app session, newest last. Kept in memory only: after
// a relaunch or reload the browser history may not hold these pages any more
// (iOS home-screen apps restore the last page with an empty history), so a
// stored record would make history.back() silently do nothing.
let current: string | null = null;
let previous: string | null = null;

/**
 * App-style back arrow. It is shown only when the site runs as an installed
 * app, where the browser's own back button is missing (see the CSS).
 */
export function BackButton({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const router = useRouter();
  const parent = parentHref(locale, pathname, search);

  // Remember the in-app page the visitor came from, so going up to it steps
  // back through the history instead of adding a new entry.
  useEffect(() => {
    // The head script marks iOS home-screen apps; an error page re-renders
    // the document without it, so mark it again here.
    if ((navigator as Navigator & { standalone?: boolean }).standalone)
      document.documentElement.dataset.standalone = "1";
    if (current && !samePage(current, pathname)) previous = current;
    current = pathname;
  }, [pathname]);

  if (!parent) return null;
  const target = parent;

  function goBack(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0)
      return;
    event.preventDefault();
    if (previous && samePage(previous, target)) {
      const from = location.href;
      history.back();
      // If the history had nothing to go back to, open the parent instead.
      window.setTimeout(() => {
        if (location.href === from) router.replace(target);
      }, 400);
      return;
    }
    router.replace(target);
  }

  return (
    <Link
      href={parent}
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
