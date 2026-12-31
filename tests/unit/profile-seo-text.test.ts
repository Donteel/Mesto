import { describe, expect, it } from "vitest";
import {
  clip,
  localeSegments,
  profileDescription,
  titleArea,
  writtenIn,
} from "../../src/features/seo/profile-text";

const base = { category: null, areas: [], services: [] };

describe("profile search description", () => {
  it("tells the page language from the script", () => {
    expect(writtenIn("Ремонт компьютеров", "ru")).toBe(true);
    expect(writtenIn("Ремонт компьютеров", "he")).toBe(false);
    expect(writtenIn("הסרת קעקועים בנהריה", "he")).toBe(true);
    expect(writtenIn("Daniel Technical", "ru")).toBe(false);
  });

  it("keeps only the parts written in the page language", () => {
    const text =
      "עוגות וקינוחים בהזמנה אישית\nТорты и сладости на заказ. Свежие ягоды и крем.";
    expect(localeSegments(text, "he")).toBe("עוגות וקינוחים בהזמנה אישית");
    expect(localeSegments(text, "ru")).toBe(
      "Торты и сладости на заказ. Свежие ягоды и крем.",
    );
  });

  it("never shows Hebrew text on a Russian page", () => {
    const description = profileDescription(
      {
        ...base,
        name: "LaserClear.nahariya",
        description:
          "שמי נתנאל אני מומחה להסרת קעקועים מנהריה עובד עם המכשיר מקצועי שמאפשר להסיר קעקוע בצורה יסודית",
        category: "Татуировки",
        areas: ["Нагария"],
      },
      "ru",
    );
    expect(description).not.toMatch(/\p{Script=Hebrew}/u);
    expect(description).toContain("татуировки, Нагария");
    expect([...description].length).toBeLessThanOrEqual(160);
  });

  it("builds a Hebrew sentence from category, area and Hebrew services", () => {
    const description = profileDescription(
      {
        ...base,
        name: "Daniel Technical",
        description: "Занимаюсь ремонтом компьютеров.",
        category: "תיקון מחשבים",
        areas: ["צפון"],
        services: [
          { name: "Чистка компьютера", price: 300 },
          { name: "התקנת Windows", price: 150 },
        ],
      },
      "he",
    );
    expect(description).not.toMatch(/\p{Script=Cyrillic}/u);
    expect(description).toContain("תיקון מחשבים, צפון");
    expect(description).toContain("התקנת Windows");
    expect(description).toContain("150");
  });

  it("tells apart two masters with the same category and place", () => {
    const facts = {
      ...base,
      description: "Косметолог.",
      category: "קוסמטיקה וטיפולי פנים",
      areas: ["בת ים"],
    };
    const anna = profileDescription({ ...facts, name: "Anna" }, "he");
    const elena = profileDescription({ ...facts, name: "Elena" }, "he");
    expect(anna).toContain("Anna: קוסמטיקה וטיפולי פנים, בת ים");
    expect(anna).not.toBe(elena);
    // A name in the other script stays out of the description.
    expect(profileDescription({ ...facts, name: "Анна" }, "he")).not.toMatch(
      /\p{Script=Cyrillic}/u,
    );
  });

  it("uses the master's own words when they are long enough", () => {
    const text =
      "Занимаюсь ремонтом, диагностикой, сборкой и модернизацией компьютеров. Помогаю подобрать комплектующие и установить Windows.";
    expect(
      profileDescription({ ...base, name: "D", description: text }, "ru"),
    ).toBe(text);
  });

  it("cuts at a word boundary", () => {
    const cut = clip("слово ".repeat(60));
    expect([...cut].length).toBeLessThanOrEqual(160);
    expect(cut.endsWith("слово…")).toBe(true);
  });

  it("names one place or the country in the title", () => {
    expect(titleArea(["Хайфа"], false, "ru")).toBe("Хайфа");
    expect(titleArea(["Север", "Центр"], false, "ru")).toBe("Израиль");
    expect(titleArea(["כל הארץ"], true, "he")).toBe("ישראל");
    expect(titleArea([], false, "ru")).toBe(null);
  });
});
