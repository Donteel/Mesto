"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { direction, type Locale } from "@/i18n/config";
import header from "@/components/layout/site-header.module.css";
import { colorVariables, logoVariables } from "./css";
import { siteThemeMessages } from "./messages";
import type { ColorMode, SiteTheme, ThemeColors } from "./registry";
import type { SiteThemeSettings } from "./settings";
import { Snow } from "./snow";
import styles from "./preview.module.css";

/** The usual look: the default palette of globals.css (kept equal by a test). */
export const usualColors: Record<ColorMode, ThemeColors> = {
  light: {
    background: "#f3f8fc",
    surface: "#ffffff",
    muted: "#e4eff7",
    foreground: "#283e50",
    primary: "#376b94",
    "primary-foreground": "#ffffff",
    border: "#d4e2ed",
    ring: "#376b94",
    "page-glow": "#e5f1f9",
    "hero-start": "#eaf4fa",
    "hero-end": "#d8eaf5",
    danger: "#b91c1c",
  },
  dark: {
    background: "#161f29",
    surface: "#202d3b",
    muted: "#2e3f50",
    foreground: "#e5eef5",
    primary: "#a6cbe5",
    "primary-foreground": "#172d40",
    border: "#42576b",
    ring: "#a6cbe5",
    "page-glow": "#253a4d",
    "hero-start": "#2c465d",
    "hero-end": "#203448",
    danger: "#ffb4ab",
  },
};

const sizes = {
  desktop: { width: 1120, height: 860 },
  phone: { width: 390, height: 824 },
};

/** The site with these settings, saved or not. Visitors never see it. */
export function ThemePreview({
  locale,
  theme,
  settings,
}: {
  locale: Locale;
  theme: SiteTheme;
  settings: SiteThemeSettings;
}) {
  const t = siteThemeMessages[locale];
  const [chosen, setDevice] = useState<"desktop" | "phone" | null>(null);
  const [mode, setMode] = useState<ColorMode>("light");
  const box = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(0);
  useEffect(() => {
    if (!box.current) return;
    const observer = new ResizeObserver(([entry]) =>
      setRoom(entry.contentRect.width),
    );
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  // A phone shows its own version first; the wide one would be tiny there.
  const device = chosen ?? (room && room < 600 ? "phone" : "desktop");
  const size = sizes[device];
  const scale = Math.min(1, (room || size.width) / size.width);
  const variables = {
    ...colorVariables((settings.colors ? theme.colors : usualColors)[mode]),
    ...(settings.logo && logoVariables(theme, mode)),
    "--brand-ink": mode === "dark" ? "#f4f4f1" : "#27272a",
    colorScheme: mode,
    width: size.width,
    height: size.height,
    transform: `scale(${scale})`,
  } as CSSProperties;
  const choice = <T extends string>(
    label: string,
    value: T,
    current: T,
    set: (value: T) => void,
  ) => (
    <button
      type="button"
      aria-pressed={value === current}
      onClick={() => set(value)}
      className="min-h-11 rounded-xl px-4 text-sm font-medium aria-pressed:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
    >
      {label}
    </button>
  );
  return (
    <section aria-label={t.preview} className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <h2 className="text-xl font-semibold">{t.preview}</h2>
        <div className="flex flex-wrap gap-x-4">
          <div role="group" className="flex">
            {choice(t.desktop, "desktop", device, setDevice)}
            {choice(t.phone, "phone", device, setDevice)}
          </div>
          <div role="group" className="flex">
            {choice(t.light, "light", mode, setMode)}
            {choice(t.dark, "dark", mode, setMode)}
          </div>
        </div>
      </div>
      <div ref={box}>
        <div
          inert
          className={`mx-auto ${styles.viewport}`}
          style={{ width: size.width * scale, height: size.height * scale }}
        >
          <div
            className={styles.page}
            style={variables}
            dir={direction(locale)}
            data-theme-preview={theme.id}
            data-device={device}
            data-theme={mode}
            data-event-logo={settings.logo ? theme.id : undefined}
            data-event-decor={settings.decor ? theme.id : undefined}
          >
            <Snow
              settings={settings}
              preview={{ phone: device === "phone", dark: mode === "dark" }}
            />
            <div className={`site-header ${styles.header}`}>
              <span className={styles.brand}>
                <span className={header.mark} />
                <span className={styles.wordmark}>mesto.</span>
              </span>
              <span className={styles.city}>{t.sample.city}</span>
              <span className={styles.button}>{t.sample.signIn}</span>
            </div>
            <div className={styles.hero}>
              <div>
                <div className={styles.title}>{t.sample.heading}</div>
                <div className={styles.text}>{t.sample.text}</div>
                <div className={styles.search}>
                  <span>{t.sample.search}</span>
                  <span className={styles.button}>{t.sample.find}</span>
                </div>
              </div>
              {device === "desktop" && (
                <div className={styles.menu}>
                  {t.sample.menu.map((item) => (
                    <span key={item}>{item}</span>
                  ))}
                </div>
              )}
            </div>
            <div className={styles.heading}>
              <div className={styles.subtitle}>{t.sample.catalog}</div>
              <span className={styles.link}>{t.sample.all}</span>
            </div>
            <div className={styles.cards}>
              {t.sample.cards
                .slice(0, device === "phone" ? 1 : 3)
                .map(([name, work, area]) => (
                  <div key={name} className={styles.card}>
                    <span className={styles.avatar}>{name[0]}</span>
                    <b>{name}</b>
                    <em>{work}</em>
                    <small>{area}</small>
                  </div>
                ))}
            </div>
            <div className={styles.more}>
              <span className={`${styles.button} ${styles.outline}`}>
                {t.sample.more}
              </span>
            </div>
            <div className={`site-footer ${styles.footer}`}>
              <span dir="ltr">mesto.</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
