import { expect, it } from "vitest";
import { locationOptions, matchesLocation } from "@/features/locations/search";
import { regionCodes } from "@/features/locations/schema";

const cities = [
  { code: "haifa", label: "Хайфа", search: "חיפה Haifa" },
  { code: "il-7700", label: "Афула", search: "עפולה Afula" },
  { code: "beer-sheva", label: "Беэр-Шева", search: "באר שבע Beer Sheva" },
];

it("lists every region before alphabetically sorted cities without mutating the source", () => {
  const options = locationOptions(cities, "ru", true);
  expect(options.slice(0, 7).map((o) => o.code)).toEqual(
    regionCodes.map((code) => `zone-${code}`),
  );
  expect(options.slice(7).map((o) => o.code)).toEqual([
    "il-7700",
    "beer-sheva",
    "haifa",
  ]);
  expect(cities[0].code).toBe("haifa");
});

it("sorts Hebrew cities by the displayed name and excludes regions from city-only pickers", () => {
  const options = locationOptions(
    [
      { code: "haifa", label: "חיפה" },
      { code: "il-7700", label: "עפולה" },
      { code: "ashdod", label: "אשדוד" },
    ],
    "he",
    false,
  );
  expect(options.map((o) => o.code)).toEqual(["ashdod", "haifa", "il-7700"]);
});

it.each(["Афлуа", "Афла", "Aful", "Afual", "עפלה"])(
  "suggests Afula for a partial name or typo: %s",
  (query) => {
    expect(matchesLocation(cities[1], query)).toBe(true);
  },
);

it("matches region names and aliases with a typo in all three languages", () => {
  const north = locationOptions([], "ru", true).find(
    (o) => o.code === "zone-north",
  )!;
  for (const query of ["Севре", "North", "Nroth", "צפן"])
    expect(matchesLocation(north, query)).toBe(true);
});

it("supports multiword names, accents and punctuation", () => {
  expect(matchesLocation(cities[2], "beer shvea")).toBe(true);
  expect(
    matchesLocation({ code: "x", label: "Неве-Шаанан" }, "невё шаанан"),
  ).toBe(true);
});

it("avoids fuzzy matches for very short or unrelated queries", () => {
  expect(matchesLocation(cities[0], "Ха")).toBe(true);
  for (const query of ["Хф", "zzzz", "Москва", "Haifa Paris"])
    expect(matchesLocation(cities[0], query)).toBe(false);
});
