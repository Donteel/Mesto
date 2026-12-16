import { describe, expect, it } from "vitest";
import {
  areaLabel,
  cardSummary,
  initials,
  openStatus,
} from "../../src/features/catalog/presentation";

describe("catalog card summary", () => {
  it("removes phones, emoji and list markers", () => {
    expect(
      cardSummary(
        "Перевозки” Maximum הובלות Тел:0508937187 • Квартирный офисный переезд,🚛 Доставка с магазина IKEA • 🪛Разборка-Сборка",
      ),
    ).toBe(
      "Перевозки” Maximum הובלות, Квартирный офисный переезд, Доставка с магазина IKEA, Разборка-Сборка",
    );
    expect(cardSummary("Звоните +972 50-123-45-67 ✨")).toBe("Звоните");
  });
  it("keeps dashes, years and short numbers", () => {
    expect(cardSummary("Мастерская — с 2015-2024, 3 года гарантии")).toBe(
      "Мастерская — с 2015-2024, 3 года гарантии",
    );
    expect(cardSummary("Отель и тело")).toBe("Отель и тело");
  });
  it("limits length by characters", () => {
    expect([...cardSummary("а".repeat(300))]).toHaveLength(160);
  });
});

describe("avatar initials", () => {
  it("takes the first letters of up to two words", () => {
    expect(initials("Daniel Technical")).toBe("DT");
    expect(initials("irina")).toBe("I");
    expect(initials("3D WORKSHOP")).toBe("3W");
    expect(initials("LaserClear.nahariya")).toBe("LN");
    expect(initials("שמי נתנאל")).toBe("שנ");
  });
});

describe("open status in Israel time", () => {
  const week = [
    null,
    { open: "09:00", close: "18:00" },
    null,
    null,
    null,
    null,
    null,
  ];
  // 2026-11-23 is a Monday; Israel is UTC+2 in November.
  it("reports open, later and closed", () => {
    expect(openStatus(week, new Date("2026-11-23T08:00:00Z"))).toEqual({
      state: "open",
      until: "18:00",
    });
    expect(openStatus(week, new Date("2026-11-23T05:30:00Z"))).toEqual({
      state: "later",
      from: "09:00",
    });
    expect(openStatus(week, new Date("2026-11-23T16:00:00Z"))).toEqual({
      state: "closed",
    });
    expect(openStatus(week, new Date("2026-11-24T08:00:00Z"))).toEqual({
      state: "closed",
    });
  });
  it("ignores missing or malformed schedules", () => {
    expect(openStatus(null)).toBeNull();
    expect(openStatus([1, 2])).toBeNull();
  });
});

describe("service area label", () => {
  const city = (code: string) => ({ afula: "Афула", haifa: "Хайфа" })[code];
  const region = (code: string) => ({ north: "Север" })[code];
  const base = {
    service_country: false,
    city_code: null,
    service_city_codes: [] as string[],
    service_region_codes: [] as string[],
  };
  it("summarises served places", () => {
    expect(
      areaLabel({ ...base, service_country: true }, city, region, "Вся страна"),
    ).toBe("Вся страна");
    expect(
      areaLabel(
        {
          ...base,
          city_code: "afula",
          service_city_codes: ["afula", "haifa"],
          service_region_codes: ["north"],
        },
        city,
        region,
        "",
      ),
    ).toBe("Афула +2");
    expect(
      areaLabel({ ...base, service_region_codes: ["north"] }, city, region, ""),
    ).toBe("Север");
    expect(
      areaLabel({ ...base, service_city_codes: ["gone"] }, city, region, ""),
    ).toBeNull();
  });
});

describe("cardSummary cut", () => {
  it("ends a long text at a word boundary with an ellipsis", () => {
    const text = "Делаем простые и красивые сайты для малого бизнеса ".repeat(
      8,
    );
    const summary = cardSummary(text, 60);
    expect(summary.endsWith("…")).toBe(true);
    expect([...summary].length).toBeLessThanOrEqual(60);
    expect(text.startsWith(summary.slice(0, -1))).toBe(true);
    expect(summary.slice(0, -1)).not.toMatch(/\s$/);
    expect(text.charAt(summary.length - 1)).toBe(" ");
  });
  it("keeps short text as is", () => {
    expect(cardSummary("Ремонт техники", 60)).toBe("Ремонт техники");
  });
});
