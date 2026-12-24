"use client";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { startSnow } from "./snow-engine";
import type { SiteThemeSettings } from "./settings";
import styles from "./snow.module.css";

const calmQuery = "(prefers-reduced-motion: reduce)";
const phoneQuery =
  "(max-width: 767px), (hover: none) and (pointer: coarse) and (max-width: 1024px)";

function useMedia(query: string) {
  return useSyncExternalStore(
    (notify) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", notify);
      return () => media.removeEventListener("change", notify);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

const siteIsDark = () => document.documentElement.dataset.theme === "dark";

/**
 * Snow over the page, or inside a preview (`preview`), which decides about
 * phone and dark mode itself. Nobody who asked for less motion sees it move.
 */
export function Snow({
  settings,
  preview,
}: {
  settings: SiteThemeSettings;
  preview?: { phone: boolean; dark: boolean };
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const calm = useMedia(calmQuery);
  const smallScreen = useMedia(phoneQuery);
  const phone = preview ? preview.phone : smallScreen;
  const dark = preview?.dark;
  const shown =
    settings.snow &&
    (settings.snowOnPhones || !phone) &&
    (!calm || Boolean(preview));
  const { amount, speed, size, opacity, glow } = settings;
  useEffect(() => {
    if (!shown || !canvas.current) return;
    return startSnow(
      canvas.current,
      { amount, speed, size, opacity, glow },
      {
        isDark: dark === undefined ? siteIsDark : () => dark,
        still: calm,
      },
    );
  }, [shown, calm, dark, amount, speed, size, opacity, glow]);
  if (!shown) return null;
  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      data-snow=""
      className={preview ? styles.inside : styles.page}
    />
  );
}
