"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { chatMessages } from "./messages";
import { ThreadList } from "./thread-list";
import { ChatIcon } from "./messenger-ui";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import styles from "./messenger.module.css";

export function Messenger({
  locale,
  children,
}: {
  locale: Locale;
  children: ReactNode;
}) {
  const path = usePathname();
  const active = path !== `/${locale}/messages`;
  const t = chatMessages[locale];
  const frame = useRef<HTMLElement>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    const mobile = window.matchMedia("(max-width: 700px)");
    const previousOverflow = document.body.style.overflow;
    const resize = () => {
      document.body.style.overflow = mobile.matches
        ? "hidden"
        : previousOverflow;
      if (viewport && mobile.matches) {
        frame.current?.style.setProperty(
          "--messenger-viewport",
          `${viewport.height}px`,
        );
        frame.current?.style.setProperty(
          "--messenger-offset",
          `${viewport.offsetTop}px`,
        );
      } else {
        frame.current?.style.removeProperty("--messenger-viewport");
        frame.current?.style.removeProperty("--messenger-offset");
      }
    };
    resize();
    viewport?.addEventListener("resize", resize);
    viewport?.addEventListener("scroll", resize);
    window.addEventListener("resize", resize);
    return () => {
      document.body.style.overflow = previousOverflow;
      viewport?.removeEventListener("resize", resize);
      viewport?.removeEventListener("scroll", resize);
      window.removeEventListener("resize", resize);
    };
  }, []);
  return (
    <section
      ref={frame}
      className={styles.workspace}
      data-conversation={active}
      aria-label={t.title}
    >
      <aside className={styles.sidebar} aria-label={t.conversations}>
        <header className={styles.inboxHeader}>
          <Link
            href={`/${locale}/dashboard`}
            className={styles.iconButton}
            aria-label={t.dashboard}
            title={t.dashboard}
          >
            <ChatIcon name="back" />
          </Link>
          <h1>{t.title}</h1>
          <Link
            className={styles.catalogLink}
            href={`/${locale}?view=catalog#catalog`}
            title={t.catalog}
          >
            <ChatIcon name="chat" />
            <span className="sr-only">{t.catalog}</span>
          </Link>
        </header>
        <ThreadList locale={locale} />
        <div className={styles.mobileSettings}>
          <LanguageSwitcher locale={locale} />
          <ThemeToggle locale={locale} />
        </div>
      </aside>
      <div className={styles.conversation}>{children}</div>
    </section>
  );
}

export function MessengerEmpty({ locale }: { locale: Locale }) {
  const t = chatMessages[locale];
  return (
    <div className={styles.welcome}>
      <span className={styles.welcomeIcon}>
        <ChatIcon name="chat" />
      </span>
      <h2>{t.chooseChat}</h2>
      <p>{t.chooseChatHint}</p>
      <Link href={`/${locale}?view=catalog#catalog`}>{t.catalog}</Link>
      <small>{t.privacy}</small>
    </div>
  );
}
