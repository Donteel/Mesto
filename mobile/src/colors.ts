import type { PaletteId } from "@/features/appearance/palettes";

export type Colors = Record<
  | "background"
  | "surface"
  | "muted"
  | "foreground"
  | "primary"
  | "primaryForeground"
  | "border"
  | "danger",
  string
>;

// The site's own shades (src/app/globals.css); tests/unit/mobile-colors.test.ts
// fails when the two differ.
export const paletteColors: Record<PaletteId, { light: Colors; dark: Colors }> =
  {
    sky: {
      light: {
        background: "#f3f8fc",
        surface: "#ffffff",
        muted: "#e4eff7",
        foreground: "#283e50",
        primary: "#376b94",
        primaryForeground: "#ffffff",
        border: "#d4e2ed",
        danger: "#b91c1c",
      },
      dark: {
        background: "#161f29",
        surface: "#202d3b",
        muted: "#2e3f50",
        foreground: "#e5eef5",
        primary: "#a6cbe5",
        primaryForeground: "#172d40",
        border: "#42576b",
        danger: "#ffb4ab",
      },
    },
    tea: {
      light: {
        background: "#f5f7f2",
        surface: "#ffffff",
        muted: "#e7ede1",
        foreground: "#2e4035",
        primary: "#4e6d55",
        primaryForeground: "#ffffff",
        border: "#d8e2d3",
        danger: "#b91c1c",
      },
      dark: {
        background: "#18211c",
        surface: "#243129",
        muted: "#33463a",
        foreground: "#e9f0e7",
        primary: "#b6cfad",
        primaryForeground: "#213324",
        border: "#465d4b",
        danger: "#ffb4ab",
      },
    },
    lavender: {
      light: {
        background: "#f8f5fa",
        surface: "#ffffff",
        muted: "#eee7f2",
        foreground: "#44394f",
        primary: "#79618e",
        primaryForeground: "#ffffff",
        border: "#e2d9e9",
        danger: "#b91c1c",
      },
      dark: {
        background: "#231e2b",
        surface: "#302938",
        muted: "#42384c",
        foreground: "#f0eaf5",
        primary: "#cebbdf",
        primaryForeground: "#30243e",
        border: "#594c66",
        danger: "#ffb4ab",
      },
    },
    autumn: {
      light: {
        background: "#fbf5f0",
        surface: "#fffcf9",
        muted: "#f3e6dc",
        foreground: "#543d32",
        primary: "#a35f45",
        primaryForeground: "#ffffff",
        border: "#ead8cb",
        danger: "#b91c1c",
      },
      dark: {
        background: "#2b211c",
        surface: "#3a2d25",
        muted: "#4e3c31",
        foreground: "#f7ece2",
        primary: "#e5b69b",
        primaryForeground: "#3b261b",
        border: "#68503f",
        danger: "#ffb4ab",
      },
    },
    graphite: {
      light: {
        background: "#f4f4f4",
        surface: "#ffffff",
        muted: "#e8e8e8",
        foreground: "#333333",
        primary: "#535353",
        primaryForeground: "#ffffff",
        border: "#dcdcdc",
        danger: "#b91c1c",
      },
      dark: {
        background: "#1c1c1c",
        surface: "#292929",
        muted: "#3b3b3b",
        foreground: "#f0f0f0",
        primary: "#cccccc",
        primaryForeground: "#292929",
        border: "#515151",
        danger: "#ffb4ab",
      },
    },
    cream: {
      light: {
        background: "#faf6ef",
        surface: "#fffdf9",
        muted: "#f1e8d9",
        foreground: "#4f4334",
        primary: "#896641",
        primaryForeground: "#ffffff",
        border: "#e6dbca",
        danger: "#b91c1c",
      },
      dark: {
        background: "#29241d",
        surface: "#373025",
        muted: "#493f30",
        foreground: "#f5edde",
        primary: "#dcc6a2",
        primaryForeground: "#342a1b",
        border: "#60533f",
        danger: "#ffb4ab",
      },
    },
  };
