import { createContext, useContext } from "react";
import type { Colors } from "./colors";

export type Theme = { colors: Colors; dark: boolean };
export const ThemeContext = createContext<Theme | null>(null);

export function useTheme() {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error("Theme is missing");
  return theme;
}

/** A see-through shade of a #rrggbb color. */
export function alpha(hex: string, opacity: number) {
  return `${hex}${Math.round(opacity * 255)
    .toString(16)
    .padStart(2, "0")}`;
}

/** `share` of the first color over the second one, as color-mix() on the site. */
export function mix(first: string, second: string, share: number) {
  const part = (hex: string, at: number) => parseInt(hex.slice(at, at + 2), 16);
  return `#${[1, 3, 5]
    .map((at) =>
      Math.round(part(first, at) * share + part(second, at) * (1 - share))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

/** The site's own measures, one place for every screen. */
export const radius = { card: 20, control: 14, small: 12, pill: 999 } as const;
/** Between two blocks of a page. */
export const SECTION_GAP = 34;
/** From the edge of the screen. */
export const EDGE = 16;
