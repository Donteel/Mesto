import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { placeFromQuery } from "@/features/locations/query-place";

// Real locality names from the committed migrations (latest RU/HE spelling).
function readCities() {
  const read = (file: string) =>
    fs.readFileSync(`supabase/migrations/${file}`, "utf8");
  const row =
    /\('((?:il-\d+|[a-z]+-[a-z-]+|[a-z]{4,}))','((?:[^']|'')*)','((?:[^']|'')*)'(?:,'((?:[^']|'')*)','[a-z-]+')?/g;
  const cities = new Map<
    string,
    { code: string; name_ru: string; name_he: string; name_en: string }
  >();
  for (const m of read("20261028000600_localities.sql").matchAll(row))
    if (m[4] !== undefined)
      cities.set(m[1], {
        code: m[1],
        name_ru: m[2],
        name_he: m[3],
        name_en: m[4],
      });
  for (const m of read("20261126000100_locality_names.sql").matchAll(row)) {
    const city = cities.get(m[1]);
    if (city) Object.assign(city, { name_ru: m[2], name_he: m[3] });
  }
  return [...cities.values()];
}
const cities = readCities();

describe("placeFromQuery", () => {
  it("reads the whole locality list", () => {
    expect(cities.length).toBeGreaterThan(1200);
    expect(cities.find((c) => c.code === "il-7700")?.name_ru).toBe("Афула");
  });

  it.each([
    ["электрик Афула", "il-7700", "электрик"],
    ["маникюр в Афуле", "il-7700", "маникюр"],
    ["חשמלאי בעפולה", "il-7700", "חשמלאי"],
    ["Afula", "il-7700", ""],
    ["маникюр в Хайфе", "haifa", "маникюр"],
    ["ремонт Тель-Авив", "tel-aviv", "ремонт"],
    ["מניקור בתל אביב", "tel-aviv", "מניקור"],
    ["Кирьят-Шмона", "il-2800", ""],
    ["קרית שמונה", "il-2800", ""],
    ["торты Беэр-Шева", "beer-sheva", "торты"],
    ["Ришон ле-Цион", "rishon-lezion", ""],
    ["в Нетании", "netanya", ""],
    ["Кфар-Сава сантехник", "il-6900", "сантехник"],
    ["на севере", "zone-north", ""],
    ["מסגר בצפון", "zone-north", "מסגר"],
    ["Гуш-Дан уборка", "zone-tel-aviv", "уборка"],
  ])("finds the place in «%s»", (query, place, rest) => {
    expect(placeFromQuery(query, cities)).toEqual({ place, rest });
  });

  it("leaves ordinary service words as text", () => {
    const words =
      `электрик сантехник маникюр педикюр ремонт техники стиральных машин холодильников кондиционеров парикмахер барбер стрижка брови ресницы массаж косметолог тату фотограф торты выпечка репетитор английский уборка клининг переезд юрист бухгалтер няня садовник плитка мебель дизайн программист компьютер телефон ногти шугаринг макияж свадьба йога тренер грумер окна двери замки сварка автосервис
      חשמלאי אינסטלטור מניקור פדיקור תיקון מכונות כביסה מקררים מזגנים תספורת גבות ריסים עיסוי קוסמטיקאית קעקוע צלם עוגות מורה אנגלית ניקיון הובלות עורך דין רואה חשבון גנן ריצוף שיפוצים רהיטים עיצוב מחשב ציפורניים איפור חתונה יוגה מאמן כלבים חלונות דלתות מנעולים ריתוך מוסך
      electrician plumber manicure repair cleaning moving tutor photographer cakes massage nails yoga trainer furniture design computer wedding`.split(
        /\s+/,
      );
    for (const word of words)
      expect(placeFromQuery(word, cities), word).toBeNull();
  });

  it("does not guess between places that share a name", () => {
    // Two kibbutzim: Эйн-Харод (меухад) and Эйн-Харод (ихуд).
    expect(placeFromQuery("Эйн-Харод", cities)).toBeNull();
    expect(placeFromQuery("Эйн-Харод (ихуд)", cities)?.place).toBe("il-89");
  });

  it("ignores empty text and part of a longer word", () => {
    expect(placeFromQuery("  ", cities)).toBeNull();
    expect(placeFromQuery("Тель-Авивский", cities)).toBeNull();
  });
});
