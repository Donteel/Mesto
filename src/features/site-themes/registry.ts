import type { Locale } from "@/i18n/config";
import type { SiteThemeSettings } from "./settings";

/** The site's color tokens (src/app/globals.css) that a theme replaces. */
export const colorTokens = [
  "background",
  "surface",
  "muted",
  "foreground",
  "primary",
  "primary-foreground",
  "border",
  "ring",
  "page-glow",
  "hero-start",
  "hero-end",
  "danger",
] as const;
export type ThemeColors = Record<(typeof colorTokens)[number], string>;
export type ColorMode = "light" | "dark";

export type SiteTheme = {
  id: string;
  name: Record<Locale, string>;
  description: Record<Locale, string>;
  /** Replace the default palette; palettes a visitor or master chose stay. */
  colors: Record<ColorMode, ThemeColors>;
  /** Drawn over the 48 × 32 px mark of the header; `box` is in those pixels,
   * so the letter stays exactly where the original one is. */
  logo: Record<ColorMode, string> & {
    box: { x: number; y: number; width: number; height: number };
  };
  defaults: SiteThemeSettings;
};

/**
 * Every festive look. To add one: an entry here, its pictures in
 * public/events/<id>/ and its decorations in <id>.css (imported by view.tsx).
 * The admin section, dates, preview and storage work for it without changes.
 */
export const siteThemes = [
  {
    id: "winter",
    name: { ru: "Зима / Новый год", he: "חורף / שנה חדשה" },
    description: {
      ru: "Снег, холодные синие цвета, логотип в колпаке, гирлянда",
      he: "שלג, גוונים כחולים וקרירים, לוגו עם כובע, שרשרת אורות",
    },
    colors: {
      light: {
        background: "#e9f0f7",
        surface: "#ffffff",
        muted: "#dbe6f1",
        foreground: "#1f2c3d",
        primary: "#1f4a7a",
        "primary-foreground": "#ffffff",
        border: "#c5d4e3",
        ring: "#1f4a7a",
        "page-glow": "#cfe1f2",
        "hero-start": "#d5e5f4",
        "hero-end": "#b9d2ea",
        danger: "#b3202c",
      },
      dark: {
        background: "#0f1a2b",
        surface: "#18273d",
        muted: "#243852",
        foreground: "#e8f0f9",
        primary: "#a9cff2",
        "primary-foreground": "#0f2238",
        border: "#3a5272",
        ring: "#a9cff2",
        "page-glow": "#1d3657",
        "hero-start": "#1d3a5e",
        "hero-end": "#15294a",
        danger: "#ffb4ab",
      },
    },
    logo: {
      light: "/events/winter/logo.webp",
      dark: "/events/winter/logo-dark.webp",
      box: { x: -0.55, y: -12.3, width: 48, height: 42.6 },
    },
    defaults: {
      colors: true,
      logo: true,
      decor: true,
      snow: true,
      snowOnPhones: true,
      amount: 40,
      speed: 40,
      size: 45,
      opacity: 80,
      glow: 50,
    },
  },
] as const satisfies readonly SiteTheme[];

export function findTheme(id: string): SiteTheme | undefined {
  return siteThemes.find((theme) => theme.id === id);
}
