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
