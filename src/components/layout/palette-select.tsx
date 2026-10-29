"use client";
import { useLayoutEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import type { Locale } from "@/i18n/config";
import {
  isPalette,
  palettes,
  type PaletteId,
} from "@/features/appearance/palettes";
let choice: PaletteId = "tea";
function read() {
  return document.documentElement.dataset.palette || "tea";
}
function restore() {
  try {
    const saved = localStorage.getItem("mesto-palette");
    if (isPalette(saved)) choice = saved;
  } catch {}
  document.documentElement.dataset.palette = choice;
}
function subscribe(callback: () => void) {
  const update = () => {
    restore();
    callback();
  };
  window.addEventListener("storage", update);
  window.addEventListener("mesto-palette", update);
  return () => {
    window.removeEventListener("storage", update);
    window.removeEventListener("mesto-palette", update);
  };
}
export function PaletteSelect({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const value = useSyncExternalStore(subscribe, read, () => "tea");
  useLayoutEffect(() => {
    restore();
    window.dispatchEvent(new Event("mesto-palette"));
  }, [pathname]);
  return (
    <label className="inline-flex shrink-0 items-center gap-2 rounded-full border border-border bg-surface px-3 py-2">
      <span className="sr-only">
        {locale === "ru" ? "Стиль сайта" : "סגנון האתר"}
      </span>
      <select
        aria-label={locale === "ru" ? "Стиль сайта" : "סגנון האתר"}
        className="max-w-32 bg-surface text-foreground text-xs outline-none"
        value={value}
        onChange={(event) => {
          if (!isPalette(event.target.value)) return;
          choice = event.target.value;
          try {
            localStorage.setItem("mesto-palette", choice);
          } catch {}
          restore();
          window.dispatchEvent(new Event("mesto-palette"));
        }}
      >
        {palettes.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name[locale]}
          </option>
        ))}
      </select>
    </label>
  );
}
