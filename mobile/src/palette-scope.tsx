import { useMemo, type ReactNode } from "react";
import type { PaletteId } from "@/features/appearance/palettes";
import { paletteColors } from "./colors";
import { ThemeContext, useTheme } from "./theme";

/** A master's own colors around the master's page. */
export function PaletteScope({
  palette,
  children,
}: {
  palette: PaletteId;
  children: ReactNode;
}) {
  const { dark } = useTheme();
  const theme = useMemo(
    () => ({ dark, colors: paletteColors[palette][dark ? "dark" : "light"] }),
    [dark, palette],
  );
  return (
    <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>
  );
}
