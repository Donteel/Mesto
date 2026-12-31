import { describe, expect, it } from "vitest";
import {
  citySlugs,
  landingPages,
  localRank,
  placeIndex,
  placeIndexed,
  slugify,
} from "../../src/features/local-pages/places";
import { localMessages } from "../../src/features/local-pages/messages";

const cities = [
  {
    code: "haifa",
    name_ru: "Хайфа",
    name_he: "חיפה",
    name_en: "Haifa",
    region_code: "haifa",
  },
  {
    code: "il-9100",
    name_ru: "Нагария",
    name_he: "נהרייה",
    name_en: "Nahariyya",
    region_code: "north",
  },
  {
    code: "il-7700",
    name_ru: "Афула",
    name_he: "עפולה",
    name_en: "Afula",
    region_code: "north",
  },
  {
    code: "il-1",
    name_ru: "А",
    name_he: "א",
    name_en: "Same Name",
    region_code: "south",
  },
  {
    code: "il-2",
    name_ru: "Б",
    name_he: "ב",
    name_en: "Same Name",
    region_code: "north",
  },
];
const profile = (
  category: string,
  cities: string[] = [],
  regions: string[] = [],
  country = false,
) => ({
  category_code: category,
  service_country: country,
  service_city_codes: cities,
  service_region_codes: regions,
});

describe("category + place landing pages", () => {
  it("gives cities readable unique addresses", () => {
    expect(slugify("Tel Aviv - Yafo")).toBe("tel-aviv-yafo");
    expect(slugify("Be'er Sheva")).toBe("be-er-sheva");
    const slugs = citySlugs(cities);
    expect(slugs.get("il-9100")).toBe("nahariyya");
    expect(slugs.get("haifa")).toBe("haifa");
    expect(citySlugs([{ ...cities[0], name_en: "Hefa" }]).get("haifa")).toBe(
      "haifa",
    );
    expect(slugs.get("il-1")).toBe("il-1");
    expect(slugs.get("il-2")).toBe("il-2");
  });

  it("creates pages only for places a master named", () => {
    const { byCity } = placeIndex(cities);
    const pages = landingPages(
      [
        profile("tattoo", ["il-9100"]),
        profile("tattoo", [], ["north"]),
        profile("moving", [], [], true),
        profile("inactive", ["haifa"]),
      ],
      byCity,
      new Set(["tattoo", "moving"]),
    );
    expect([...pages.get("tattoo")!.keys()].sort()).toEqual([
      "nahariyya",
      "region-north",
    ]);
    // Country-wide masters get the "in Israel" page, but no city pages.
    expect([...pages.get("moving")!.keys()]).toEqual([]);
    expect(pages.has("inactive")).toBe(false);
  });

  it("lists masters of the exact place before zone and country", () => {
    const { bySlug } = placeIndex(cities);
    const place = bySlug.get("nahariyya")!;
    const regionOf = () => null;
    expect(localRank(profile("t", ["il-9100"]), place, regionOf)).toBe(0);
    expect(localRank(profile("t", [], ["north"]), place, regionOf)).toBe(1);
    expect(localRank(profile("t", [], [], true), place, regionOf)).toBe(2);
  });

  it("offers a place to search engines from two masters on", () => {
    expect(placeIndexed(true, 1)).toBe(false);
    expect(placeIndexed(true, 2)).toBe(true);
    // The page of the whole country stays, whatever it lists.
    expect(placeIndexed(false, 1)).toBe(true);
  });

  it("writes headings without declining place names", () => {
    expect(localMessages.ru.heading("Татуировки", "Нагария")).toBe(
      "Татуировки — Нагария",
    );
    expect(localMessages.he.heading("קעקועים", "נהרייה")).toBe(
      "קעקועים בנהרייה",
    );
    expect(localMessages.ru.heading("Ремонт компьютеров", null)).toBe(
      "Ремонт компьютеров в Израиле",
    );
    for (const locale of ["ru", "he"] as const)
      expect(
        [...localMessages[locale].metaDescription("Татуировки", "Нагария", "2")]
          .length,
      ).toBeLessThanOrEqual(170);
  });
});
