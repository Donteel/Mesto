import type { regionCodes } from "./schema";

type Region = (typeof regionCodes)[number];
type City = {
  code: string;
  name_ru: string;
  name_he: string;
  name_en?: string | null;
};

/**
 * Names a customer may type for a whole zone. City names (Хайфа, Тель-Авив,
 * Иерусалим) are matched as cities: a city search already finds every master
 * who serves its zone.
 */
const regionNames: Record<Region, string[]> = {
  north: [
    "Север",
    "Галилея",
    "צפון",
    "הצפון",
    "גליל",
    "הגליל",
    "North",
    "Galilee",
  ],
  haifa: ["Крайот", "קריות", "הקריות", "Krayot"],
  center: [
    "Центр",
    "Шарон",
    "מרכז",
    "המרכז",
    "שרון",
    "השרון",
    "Center",
    "Sharon",
  ],
  "tel-aviv": ["Гуш-Дан", "גוש דן", "Gush Dan"],
  jerusalem: [],
  south: ["Юг", "Негев", "דרום", "הדרום", "נגב", "הנגב", "South", "Negev"],
  "judea-samaria": [
    "Иудея",
    "Самария",
    "Шомрон",
    "יהודה ושומרון",
    "שומרון",
    "יו״ש",
    "Judea",
    "Samaria",
  ],
};

// Words that only connect a place to the rest of the query («мастер в Афуле»).
const fillers = new Set([
  "в",
  "во",
  "на",
  "из",
  "около",
  "возле",
  "рядом",
  "с",
  "город",
  "городе",
  "г",
  "район",
  "районе",
  "in",
  "near",
  "city",
  "עיר",
  "באזור",
  "אזור",
  "ליד",
]);

const normalize = (value: string) =>
  value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replaceAll("ё", "е")
    .replace(/[״"׳']/g, "")
    // Hebrew is written with or without extra vowel letters: קרית / קריית.
    .replace(/יי/gu, "י")
    .replace(/וו/gu, "ו");

const words = (value: string) =>
  normalize(value)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

const hebrew = /\p{Script=Hebrew}/u;
const cyrillic = /\p{Script=Cyrillic}/u;

// Russian case endings: Афула, Афуле, Афулы, Афулу, Афулой → афул.
function stem(word: string) {
  return word.replace(/(ой|ей|ом|ем|ую|ая|ы|а|е|и|у|ю|я|о|ь)$/u, "");
}

function sameWord(typed: string, name: string) {
  if (typed === name) return true;
  if (hebrew.test(name)) {
    // Hebrew glues prepositions to the word: בעפולה, לחיפה, מנתניה, ובחדרה.
    const bare = typed.replace(/^[והבלמש]{1,2}/u, "");
    return bare === name || bare === name.replace(/^ה/u, "");
  }
  if (cyrillic.test(name)) {
    const a = stem(typed);
    if (a.length >= 4 && a === stem(name)) return true;
  }
  return false;
}

type Candidate = { code: string; words: string[] };

// Everyday names missing from the official list (old or short forms).
const cityAliases: Record<string, string[]> = {
  "tel-aviv": [
    "Тель-Авив",
    "תל אביב",
    "Tel Aviv",
    "Яффо",
    "Яфо",
    "יפו",
    "Jaffa",
  ],
  "il-1061": ["Нацрат-Илит", "Верхний Назарет", "נצרת עילית", "Nazareth Illit"],
  "il-240": ["Йокнеам", "יקנעם", "Yokneam"],
  "il-1200": ["Модиин", "מודיעין", "Modiin"],
  "il-6900": ["Кфар-Сава", "Kfar Saba"],
};

/**
 * Official names carry extras: «Тель-Авив — Яффо», «Киннерет (квуца)». The
 * full name always counts; its parts count only when no other place shares
 * them (two kibbutzim «Эйн-Харод» are left to the city picker).
 */
function candidates(cities: City[]): Candidate[] {
  const exact = new Map<string, string>();
  const parts = new Map<string, Set<string>>();
  const usable = (list: string[]) =>
    list.length > 1 || (list[0]?.length ?? 0) >= 4;
  const add = (code: string, name: string) => {
    const full = words(name);
    // A one-word name of 1-3 letters (Ор, Ган, אור) is too often an ordinary
    // word; such places stay reachable through the city picker.
    if (usable(full)) exact.set(full.join(" "), code);
    const pieces = name
      .replace(/\(([^)]*)\)/g, "|$1|")
      .split(/\s[—–-]\s|\|/)
      .map(words)
      .filter(usable);
    if (pieces.length < 2) return;
    for (const piece of pieces) {
      const key = piece.join(" ");
      parts.set(key, (parts.get(key) ?? new Set()).add(code));
    }
  };
  for (const city of cities) {
    for (const name of [city.name_ru, city.name_he, city.name_en ?? ""])
      add(city.code, name);
    for (const name of cityAliases[city.code] ?? []) add(city.code, name);
  }
  for (const [region, names] of Object.entries(regionNames))
    for (const name of names) add(`zone-${region}`, name);
  const all = new Map(exact);
  for (const [key, codes] of parts)
    if (!all.has(key) && codes.size === 1) all.set(key, [...codes][0]);
  // Longer names first: «Кирьят-Шмона» before a shorter name it contains.
  return [...all]
    .map(([key, code]) => ({ code, words: key.split(" ") }))
    .sort((a, b) => b.words.length - a.words.length);
}

const cache = new WeakMap<City[], Candidate[]>();

/**
 * Finds a city or zone typed into the free-text search («электрик Афула»,
 * «маникюр в Хайфе», «חשמלאי בעפולה») and returns its picker code with the
 * rest of the text, so the place filters by service area instead of being
 * looked for in masters' names and descriptions.
 */
export function placeFromQuery(
  query: string,
  cities: City[],
): { place: string; rest: string } | null {
  if (!query.trim()) return null;
  let list = cache.get(cities);
  if (!list) cache.set(cities, (list = candidates(cities)));
  const tokens = query.split(/\s+/).filter(Boolean);
  // Each typed token may hold several name words («Тель-Авив»).
  const typed = tokens.map(words);
  const flat = typed.flatMap((parts, token) =>
    parts.map((word) => ({ word, token })),
  );
  for (const candidate of list) {
    const size = candidate.words.length;
    for (let start = 0; start + size <= flat.length; start++) {
      const match = candidate.words.every((word, i) =>
        sameWord(flat[start + i].word, word),
      );
      if (!match) continue;
      const used = new Set(
        flat.slice(start, start + size).map((entry) => entry.token),
      );
      // Only whole typed words: «Тель-Авивский» is not the place «Тель-Авив».
      const covered = flat.filter((entry) => used.has(entry.token)).length;
      if (covered !== size) continue;
      const rest = tokens
        .filter((_, index) => !used.has(index))
        .filter((token) => {
          const parts = words(token);
          return parts.length && !parts.every((word) => fillers.has(word));
        })
        .join(" ");
      return { place: candidate.code, rest };
    }
  }
  return null;
}
