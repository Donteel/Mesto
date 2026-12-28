"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Locale } from "@/i18n/config";

import { profileTabLabels, type ProfileTab } from "./profile-tab-ids";

export const PROFILE_TAB_EVENT = "mesto:profile-tab";

const tabHref = (tab: ProfileTab) => (tab === "main" ? "?" : `?tab=${tab}`);

// Every tab's content is already on the page; the tab only decides which of
// it shows (see .profile-page[data-tab] in interface.css), so switching is
// instant and the address keeps the tab for sharing and reloads.
function switchTab(tab: ProfileTab) {
  const page = document.querySelector<HTMLElement>(".profile-page");
  if (page) page.dataset.tab = tab;
  const url = new URL(window.location.href);
  if (tab === "main") url.searchParams.delete("tab");
  else url.searchParams.set("tab", tab);
  // An open album or photo belongs to the tab that was left.
  url.searchParams.delete("album");
  url.searchParams.delete("photo");
  window.history.replaceState(window.history.state, "", url);
  window.dispatchEvent(
    new CustomEvent<ProfileTab>(PROFILE_TAB_EVENT, { detail: tab }),
  );
}

const plainClick = (event: React.MouseEvent) =>
  !event.defaultPrevented &&
  event.button === 0 &&
  !event.metaKey &&
  !event.ctrlKey &&
  !event.shiftKey &&
  !event.altKey;

export function ProfileTabs({
  locale,
  tabs,
  initial,
}: {
  locale: Locale;
  tabs: ProfileTab[];
  initial: ProfileTab;
}) {
  const [active, setActive] = useState(initial);
  useEffect(() => {
    const update = (event: Event) =>
      setActive((event as CustomEvent<ProfileTab>).detail);
    window.addEventListener(PROFILE_TAB_EVENT, update);
    // Pages that render without the address (the owner's cabinet) pick the
    // tab up from ?tab= once they load.
    const wanted = new URL(window.location.href).searchParams.get("tab");
    const tab = tabs.find((id) => id === wanted);
    if (tab && tab !== initial) switchTab(tab);
    return () => window.removeEventListener(PROFILE_TAB_EVENT, update);
    // Only on the first render: later changes come from the tab links.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // On a narrow phone the tabs scroll sideways: keep the open one in sight.
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = bar.current;
    const link = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !link || nav.scrollWidth <= nav.clientWidth) return;
    const box = nav.getBoundingClientRect();
    const item = link.getBoundingClientRect();
    if (item.left < box.left) nav.scrollLeft += item.left - box.left - 16;
    else if (item.right > box.right)
      nav.scrollLeft += item.right - box.right + 16;
  }, [active]);
  const labels = profileTabLabels[locale];
  return (
    <nav
      ref={bar}
      className="profile-tabs"
      aria-label={locale === "ru" ? "Разделы профиля" : "מדורי הפרופיל"}
    >
      {tabs.map((tab) => (
        <a
          key={tab}
          href={tabHref(tab)}
          aria-current={tab === active ? "page" : undefined}
          onClick={(event) => {
            if (!plainClick(event)) return;
            event.preventDefault();
            switchTab(tab);
          }}
        >
          {labels[tab]}
        </a>
      ))}
    </nav>
  );
}

/** A link inside one tab that opens another, e.g. "all services". */
export function ProfileTabLink({
  tab,
  className,
  children,
  reveal = false,
}: {
  tab: ProfileTab;
  className?: string;
  /** For links above the tabs: brings the opened content into view. */
  reveal?: boolean;
  children: ReactNode;
}) {
  return (
    <a
      href={tabHref(tab)}
      className={className}
      onClick={(event) => {
        if (!plainClick(event)) return;
        event.preventDefault();
        switchTab(tab);
        const bar = document.querySelector<HTMLElement>(".profile-tabs");
        const top = bar ? bar.getBoundingClientRect().top : 0;
        if (bar && (reveal || top < 0))
          bar.scrollIntoView({
            block: "start",
            behavior:
              reveal &&
              !window.matchMedia("(prefers-reduced-motion: reduce)").matches
                ? "smooth"
                : "auto",
          });
      }}
    >
      {children}
    </a>
  );
}
