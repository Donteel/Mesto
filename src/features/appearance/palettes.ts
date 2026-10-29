export const palettes = [
  {
    id: "sky",
    color: "#2563EB",
    light: "#f1f7ff",
    dark: "#101c30",
    name: {
      ru: "Голубой",
      he: "כחול שמיים",
    },
  },
  {
    id: "tea",
    color: "#245C46",
    light: "#f3f7ef",
    dark: "#142119",
    name: {
      ru: "Зелёный чай",
      he: "תה ירוק",
    },
  },
  {
    id: "lavender",
    color: "#7C3AED",
    light: "#f7f3fc",
    dark: "#21192d",
    name: {
      ru: "Лавандовый",
      he: "לבנדר",
    },
  },
  {
    id: "autumn",
    color: "#B45332",
    light: "#fbf3ed",
    dark: "#2b1c18",
    name: {
      ru: "Красная осень",
      he: "שלכת אדומה",
    },
  },
  {
    id: "graphite",
    color: "#374151",
    light: "#f1f2f4",
    dark: "#14161b",
    name: {
      ru: "Чёрный графит",
      he: "גרפיט",
    },
  },
  {
    id: "cream",
    color: "#9A6A31",
    light: "#faf5eb",
    dark: "#252219",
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
