export const palettes = [
  {
    id: "sky",
    color: "#2563EB",
    name: {
      ru: "Голубой",
      he: "כחול שמיים",
    },
  },
  {
    id: "tea",
    color: "#245C46",
    name: {
      ru: "Зелёный чай",
      he: "תה ירוק",
    },
  },
  {
    id: "lavender",
    color: "#7C3AED",
    name: {
      ru: "Лавандовый",
      he: "לבנדר",
    },
  },
  {
    id: "autumn",
    color: "#B45332",
    name: {
      ru: "Красная осень",
      he: "שלכת אדומה",
    },
  },
  {
    id: "graphite",
    color: "#374151",
    name: {
      ru: "Чёрный графит",
      he: "גרפיט",
    },
  },
  {
    id: "cream",
    color: "#9A6A31",
    name: {
      ru: "Кремовый",
      he: "קרם",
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
