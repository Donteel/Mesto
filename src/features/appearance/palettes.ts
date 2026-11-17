// Canonical colors identify saved palettes; visible shades live in globals.css.
export const palettes = [
  {
    id: "sky",
    color: "#2563EB",
    light: "#f3f8fc",
    dark: "#161f29",
    name: {
      ru: "Небесный",
      he: "כחול שמיים",
    },
  },
  {
    id: "tea",
    color: "#245C46",
    light: "#f5f7f2",
    dark: "#18211c",
    name: {
      ru: "Шалфей",
      he: "מרווה",
    },
  },
  {
    id: "lavender",
    color: "#7C3AED",
    light: "#f8f5fa",
    dark: "#231e2b",
    name: {
      ru: "Лаванда",
      he: "לבנדר",
    },
  },
  {
    id: "autumn",
    color: "#B45332",
    light: "#fbf5f0",
    dark: "#2b211c",
    name: {
      ru: "Терракота",
      he: "טרקוטה",
    },
  },
  {
    id: "graphite",
    color: "#374151",
    light: "#f4f4f4",
    dark: "#1c1c1c",
    name: {
      ru: "Графит",
      he: "גרפיט",
    },
  },
  {
    id: "cream",
    color: "#9A6A31",
    light: "#faf6ef",
    dark: "#29241d",
    name: {
      ru: "Песочный",
      he: "חול",
    },
  },
] as const;
export type PaletteId = (typeof palettes)[number]["id"];
export function isPalette(value: unknown): value is PaletteId {
  return palettes.some((p) => p.id === value);
}
export function paletteForColor(color: string) {
  const exact = palettes.find(
    (p) => p.color.toUpperCase() === color.toUpperCase(),
  );
  if (exact) return exact;
  if (!/^#[0-9a-f]{6}$/i.test(color)) return palettes[1];
  const rgb = (hex: string) =>
    [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const source = rgb(color);
  return palettes.reduce(
    (best, candidate) => {
      const distance = (hex: string) =>
        rgb(hex).reduce(
          (sum, channel, i) => sum + (channel - source[i]) ** 2,
          0,
        );
      return distance(candidate.color) < distance(best.color)
        ? candidate
        : best;
    },
    palettes[1] as (typeof palettes)[number],
  );
}
