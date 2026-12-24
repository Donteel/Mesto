import { z } from "zod";

/** What the owner can change in a theme. */
export type SiteThemeSettings = {
  colors: boolean;
  logo: boolean;
  decor: boolean;
  snow: boolean;
  snowOnPhones: boolean;
  /** 1–100 each; 50 is the middle of the range that looks good. */
  amount: number;
  speed: number;
  size: number;
  opacity: number;
  glow: number;
};

export const switches = [
  "colors",
  "logo",
  "decor",
  "snow",
  "snowOnPhones",
] as const;
export const ranges = ["amount", "speed", "size", "opacity", "glow"] as const;

/** Stored settings, with the theme's own value for anything missing or odd. */
export function readSettings(
  stored: unknown,
  defaults: SiteThemeSettings,
): SiteThemeSettings {
  const source =
    stored && typeof stored === "object" && !Array.isArray(stored)
      ? (stored as Record<string, unknown>)
      : {};
  const result = { ...defaults };
  for (const name of switches)
    if (typeof source[name] === "boolean") result[name] = source[name];
  for (const name of ranges) {
    const value = source[name];
    if (typeof value === "number" && Number.isFinite(value))
      result[name] = Math.min(100, Math.max(1, Math.round(value)));
  }
  return result;
}

export const themeModes = ["off", "on", "auto"] as const;
export type ThemeMode = (typeof themeModes)[number];
export type ThemeRow = {
  theme: string;
  mode: string;
  starts_on: string | null;
  ends_on: string | null;
};
export type ThemeState = "active" | "scheduled" | "inactive";

const running = (row: ThemeRow, today: string) =>
  row.mode === "on" ||
  (row.mode === "auto" &&
    !!row.starts_on &&
    !!row.ends_on &&
    row.starts_on <= today &&
    today <= row.ends_on);

/** The theme visitors see; same order as active_site_theme() in the database. */
export function currentTheme<T extends ThemeRow>(
  rows: readonly T[],
  today: string,
) {
  const order = (a: T, b: T) =>
    Number(b.mode === "on") - Number(a.mode === "on") ||
    (b.starts_on ?? "").localeCompare(a.starts_on ?? "") ||
    a.theme.localeCompare(b.theme);
  return rows.filter((row) => running(row, today)).sort(order)[0] ?? null;
}

export function themeState(
  row: ThemeRow | undefined,
  current: ThemeRow | null,
  today: string,
): ThemeState {
  if (!row || row.mode === "off") return "inactive";
  if (current?.theme === row.theme) return "active";
  // Still ahead, or waiting behind a theme that was switched on by hand.
  return row.mode === "auto" && !!row.ends_on && row.ends_on >= today
    ? "scheduled"
    : "inactive";
}

const day = z.iso.date().or(z.literal("")).default("");
const range = z.coerce.number().int().min(1).max(100);
const checked = z
  .literal("yes")
  .optional()
  .transform((value) => value === "yes");
const formSchema = z.object({
  mode: z.enum(themeModes),
  starts_on: day,
  ends_on: day,
  colors: checked,
  logo: checked,
  decor: checked,
  snow: checked,
  snowOnPhones: checked,
  amount: range,
  speed: range,
  size: range,
  opacity: range,
  glow: range,
});

export type ThemeError =
  "datesNeeded" | "datesOrder" | "invalid" | "unavailable";
export type ThemeFormState = { error: ThemeError | null; count: number };

/** The row to store, or what to correct in the form. */
export function readThemeForm(form: FormData) {
  const parsed = formSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "invalid" as const };
  const { mode, starts_on, ends_on, ...settings } = parsed.data;
  if (mode === "auto" && (!starts_on || !ends_on))
    return { error: "datesNeeded" as const };
  if (starts_on && ends_on && ends_on < starts_on)
    return { error: "datesOrder" as const };
  return {
    row: {
      mode,
      starts_on: starts_on || null,
      ends_on: ends_on || null,
      settings: settings satisfies SiteThemeSettings,
    },
  };
}
