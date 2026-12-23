"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Locale } from "@/i18n/config";
import { splitTextLinks } from "@/lib/text-links";
import { shareProfile } from "./sharing";

/**
 * The contact row of a public profile. On phones, once the row scrolls above
 * the screen it docks to the bottom edge, so contacting the specialist is
 * always one tap away. The same links move; nothing is duplicated.
 */
export function ProfileActions({ children }: { children: ReactNode }) {
  const anchor = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const [docked, setDocked] = useState(false);
  const [height, setHeight] = useState<number>();

  useEffect(() => {
    const element = anchor.current;
    if (!element) return;
    const phone = window.matchMedia("(max-width: 1023.98px)");
    let above = false;
    const update = () => setDocked(phone.matches && above);
    const observer = new IntersectionObserver(([entry]) => {
      above = !entry.isIntersecting && entry.boundingClientRect.top < 0;
      update();
    });
    observer.observe(element);
    phone.addEventListener("change", update);
    return () => {
      observer.disconnect();
      phone.removeEventListener("change", update);
    };
  }, []);

  useLayoutEffect(() => {
    if (!docked && row.current) setHeight(row.current.offsetHeight);
  }, [docked]);

  return (
    <div
      ref={anchor}
      className="profile-actions-anchor"
      style={docked && height ? { minHeight: height } : undefined}
    >
      <div
        ref={row}
        className="profile-actions"
        data-docked={docked ? "" : undefined}
      >
        {children}
      </div>
    </div>
  );
}

export function ShareProfileButton({
  locale,
  url,
  name,
}: {
  locale: Locale;
  url: string;
  name: string;
}) {
  const [status, setStatus] = useState("");
  const t =
    locale === "ru"
      ? {
          label: "Поделиться профилем",
          copied: "Ссылка скопирована",
          shared: "",
          manual: "Скопируйте ссылку: ",
        }
      : {
          label: "שיתוף הפרופיל",
          copied: "הקישור הועתק",
          shared: "",
          manual: "העתיקו את הקישור: ",
        };
  useEffect(() => {
    if (!status) return;
    const timer = window.setTimeout(() => setStatus(""), 2600);
    return () => window.clearTimeout(timer);
  }, [status]);
  return (
    <>
      <button
        type="button"
        className="profile-icon-action"
        aria-label={t.label}
        title={t.label}
        onClick={async () => {
          const result = await shareProfile(url, name, navigator);
          if (result === "copied") setStatus(t.copied);
          else if (result === "manual") setStatus(t.manual + url);
        }}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
        </svg>
      </button>
      <p role="status" aria-live="polite" className="profile-toast">
        {status}
      </p>
    </>
  );
}

/** Long biographies start as four lines with a "read more" toggle. */
export function ClampedText({
  children,
  locale,
}: {
  children: string;
  locale: Locale;
}) {
  const text = useRef<HTMLParagraphElement>(null);
  const [long, setLong] = useState(false);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    const element = text.current;
    if (!element) return;
    const measure = () =>
      setLong(element.scrollHeight > element.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <>
      <p
        ref={text}
        id="profile-about-text"
        dir="auto"
        className="profile-bio"
        data-clamped={open ? undefined : ""}
      >
        {splitTextLinks(children).map((part, index) =>
          part.href ? (
            <a
              key={index}
              href={part.href}
              dir="ltr"
              target="_blank"
              rel="noopener noreferrer nofollow ugc"
            >
              {part.text}
            </a>
          ) : (
            part.text
          ),
        )}
      </p>
      {(long || open) && (
        <button
          type="button"
          className="profile-link mt-1"
          aria-expanded={open}
          aria-controls="profile-about-text"
          onClick={() => setOpen((value) => !value)}
        >
          {open
            ? locale === "ru"
              ? "Свернуть"
              : "הצגת פחות"
            : locale === "ru"
              ? "Читать полностью"
              : "לקריאה נוספת"}
        </button>
      )}
    </>
  );
}
