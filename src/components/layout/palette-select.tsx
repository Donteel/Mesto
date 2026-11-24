"use client";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { usePathname } from "next/navigation";
import type { Locale } from "@/i18n/config";
import {
  isPalette,
  palettes,
  type PaletteId,
} from "@/features/appearance/palettes";
let choice: PaletteId = "sky";
function read() {
  return document.documentElement.dataset.palette || "sky";
}
function restore() {
  try {
    const saved = localStorage.getItem("mesto-palette");
    if (isPalette(saved)) choice = saved;
  } catch {}
  document.documentElement.dataset.palette = choice;
}
function selectPalette(id: PaletteId) {
  choice = id;
  try {
    localStorage.setItem("mesto-palette", choice);
  } catch {}
  restore();
  window.dispatchEvent(new Event("mesto-palette"));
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
export function PaletteSync() {
  const pathname = usePathname();
  useSyncExternalStore(subscribe, read, () => "sky");
  useLayoutEffect(() => {
    restore();
    window.dispatchEvent(new Event("mesto-palette"));
  }, [pathname]);
  return null;
}
export function PaletteSelect({
  locale,
  inline = false,
}: {
  locale: Locale;
  inline?: boolean;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !menu.current?.contains(event.target) &&
        menu.current
      )
        menu.current.open = false;
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  const value = useSyncExternalStore(subscribe, read, () => "sky");
  const selected = palettes.find((p) => p.id === value) ?? palettes[0];
  const label = locale === "ru" ? "Стиль сайта" : "סגנון האתר";
  const fitMenu = () => {
    const popup = menu.current?.querySelector<HTMLDivElement>(
      "[data-palette-menu]",
    );
    if (!popup || !menu.current?.open) return;
    popup.style.translate = "0px";
    const rect = popup.getBoundingClientRect();
    const shift = Math.max(
      8 - rect.left,
      Math.min(0, window.innerWidth - 8 - rect.right),
    );
    popup.style.translate = `${shift}px`;
  };
  const swatch = (p: (typeof palettes)[number]) => (
    <span
      aria-hidden="true"
      className="block size-7 rounded-full border border-foreground/25 shadow-sm"
      style={{
        background: `linear-gradient(90deg, ${p.light} 50%, ${p.dark} 50%)`,
      }}
    />
  );
  const choose = (id: PaletteId) => {
    selectPalette(id);
    if (menu.current) {
      menu.current.open = false;
      menu.current.querySelector("summary")?.focus();
    }
  };
  if (inline)
    return (
      <div
        role="group"
        aria-label={label}
        data-palette-menu
        className="grid grid-cols-3 gap-2"
      >
        {palettes.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-label={p.name[locale]}
            aria-pressed={value === p.id}
            onClick={() => choose(p.id)}
            className="flex min-h-16 flex-col items-center justify-center gap-1.5 rounded-xl border border-transparent bg-muted/45 px-1 py-2 text-xs text-foreground aria-pressed:border-primary aria-pressed:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {swatch(p)}
            <span>{p.name[locale]}</span>
          </button>
        ))}
      </div>
    );
  return (
    <details
      ref={menu}
      onToggle={(event) => {
        setOpen(event.currentTarget.open);
        fitMenu();
      }}
      className="relative shrink-0"
      onKeyDown={(event) => {
        if (event.key === "Escape" && menu.current) {
          menu.current.open = false;
          menu.current.querySelector("summary")?.focus();
        }
      }}
    >
      <summary
        role="button"
        aria-expanded={open}
        aria-controls={`site-palette-${locale}`}
        aria-label={label}
        title={label + ": " + selected.name[locale]}
        className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden"
      >
        {swatch(selected)}
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          className="size-3"
          fill="none"
          stroke="currentColor"
        >
          <path d="m4 6 4 4 4-4" />
        </svg>
      </summary>
      <div
        id={`site-palette-${locale}`}
        data-palette-menu=""
        role="group"
        aria-label={label}
        className="absolute end-0 top-full z-50 mt-2 grid w-44 grid-cols-3 gap-1 rounded-2xl border border-border bg-surface p-2 shadow-lg"
      >
        {palettes.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-label={p.name[locale]}
            title={p.name[locale]}
            aria-pressed={value === p.id}
            className="flex size-12 items-center justify-center rounded-xl border border-transparent hover:bg-muted aria-pressed:border-primary aria-pressed:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
            onClick={() => choose(p.id)}
          >
            {swatch(p)}
          </button>
        ))}
      </div>
    </details>
  );
}
