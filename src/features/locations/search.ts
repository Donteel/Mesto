import type { Locale } from "@/i18n/config";
import { locationMessages } from "./messages";
import { regionCodes, type LocationOption } from "./schema";

const regionEnglish: Record<(typeof regionCodes)[number], string> = {
  north: "North Northern",
  haifa: "Haifa",
  center: "Center Centre Central",
  "tel-aviv": "Tel Aviv Gush Dan",
  jerusalem: "Jerusalem",
  south: "South Southern",
  "judea-samaria": "Judea Samaria",
};

export function locationOptions(
  cities: LocationOption[],
  locale: Locale,
  includeRegions: boolean,
): LocationOption[] {
  const collator = new Intl.Collator(locale);
  const sorted = [...cities].sort(
    (a, b) =>
      collator.compare(a.label, b.label) || a.code.localeCompare(b.code),
  );
  return [
    ...(includeRegions
      ? regionCodes.map((code) => ({
          code: `zone-${code}`,
          label: locationMessages[locale][code],
          search: `${locationMessages.ru[code]} ${locationMessages.he[code]} ${regionEnglish[code]}`,
        }))
      : []),
    ...sorted,
  ];
}

function words(value: string) {
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replaceAll("ё", "е")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

// Bounded Damerau-Levenshtein distance includes swapped neighbouring letters.
function similar(a: string, b: string) {
  const limit = a.length < 6 ? 1 : 2;
  if (a.length < 3 || Math.abs(a.length - b.length) > limit) return false;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  let beforePrevious = previous;
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(
        current[j - 1] + 1,
        previous[j] + 1,
        previous[j - 1] + Number(a[i - 1] !== b[j - 1]),
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        current[j] = Math.min(current[j], beforePrevious[j - 2] + 1);
    }
    beforePrevious = previous;
    previous = current;
  }
  return previous[b.length] <= limit;
}

export function matchesLocation(option: LocationOption, query: string) {
  const needles = words(query);
  const names = words(`${option.label} ${option.search ?? ""}`);
  return needles.every((needle) =>
    names.some((name) => name.includes(needle) || similar(needle, name)),
  );
}
