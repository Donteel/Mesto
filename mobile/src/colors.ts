import type { PaletteId } from "@/features/appearance/palettes";
import shades from "./colors.json";

export type Colors = Record<
  | "background"
  | "surface"
  | "muted"
  | "foreground"
  | "primary"
  | "primaryForeground"
  | "border"
  | "danger"
  | "heroStart",
  string
>;

// The site's own shades (src/app/globals.css); tests/unit/mobile-colors.test.ts
// fails when the two differ. JSON, because the site's tests run without the
// app's own packages.
export const paletteColors: Record<PaletteId, { light: Colors; dark: Colors }> =
  shades;
