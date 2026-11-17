"use client";
import { useLayoutEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import type { Locale } from "@/i18n/config";
const snapshot = () => document.documentElement.dataset.theme === "dark";
const serverSnapshot = () => false;
let tabChoice: "light" | "dark" | null = null;
function syncFavicon() {
  const mode =
    document.documentElement.dataset.theme === "dark" ? "dark" : "light";
  document
    .querySelectorAll<HTMLLinkElement>('link[rel="icon"][type="image/svg+xml"]')
    .forEach((link) => {
      link.href = `/icons/favicon-${mode}.svg?v=2`;
    });
}
function restoreTheme() {
  let selected: string | null = tabChoice;
  try {
    selected = localStorage.getItem("mesto-theme");
  } catch {
    // Keep a manual choice in memory when storage is blocked.
  }
  document.documentElement.dataset.theme =
    selected === "light" || selected === "dark"
      ? selected
      : window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
  syncFavicon();
}
function subscribe(notify: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const sync = () => {
    restoreTheme();
    notify();
  };
  window.addEventListener("storage", sync);
  window.addEventListener("mesto-theme", notify);
  media.addEventListener("change", sync);
  return () => {
    window.removeEventListener("storage", sync);
    window.removeEventListener("mesto-theme", notify);
    media.removeEventListener("change", sync);
  };
}
export function ThemeSync() {
  const pathname = usePathname();
  useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  // A locale navigation can reconcile <html> without rerunning its head script.
  // Restore the persisted choice before paint after each client-side navigation.
  useLayoutEffect(() => {
    restoreTheme();
    window.dispatchEvent(new Event("mesto-theme"));
  }, [pathname]);
  return null;
}
export function ThemeToggle({ locale }: { locale: Locale }) {
  const dark = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const label =
    locale === "ru"
      ? dark
        ? "Включить светлую тему"
        : "Включить тёмную тему"
      : dark
        ? "מעבר למצב בהיר"
        : "מעבר למצב כהה";
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => {
        const next = dark ? "light" : "dark";
        tabChoice = next;
        document.documentElement.dataset.theme = next;
        syncFavicon();
        try {
          localStorage.setItem("mesto-theme", next);
        } catch {
          /* The switch still works for this tab. */
        }
        window.dispatchEvent(new Event("mesto-theme"));
      }}
      className="grid size-10 shrink-0 place-items-center rounded-full border border-border bg-surface text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        className="size-5"
      >
        {dark ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
          </>
        ) : (
          <path d="M20.5 14A8.6 8.6 0 0 1 10 3.5 8.6 8.6 0 1 0 20.5 14Z" />
        )}
      </svg>
    </button>
  );
}
