"use client";

import { useEffect, type MouseEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { parentHref, samePage } from "./back-navigation";
import styles from "./site-header.module.css";

const previousKey = "mesto-previous-page";
const currentKey = "mesto-current-page";

const labels = { ru: "Назад", he: "חזרה" };

function read(key: string) {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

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
    try {
      const current = read(currentKey);
      if (current && !samePage(current, pathname))
        sessionStorage.setItem(previousKey, current);
      sessionStorage.setItem(currentKey, pathname);
    } catch {
      // Without storage the arrow still opens the parent page.
    }
  }, [pathname]);

  if (!parent) return null;

  function goBack(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0)
      return;
    event.preventDefault();
    const previous = read(previousKey);
    if (previous && parent && samePage(previous, parent) && history.length > 1)
      history.back();
    else router.replace(parent!);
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
