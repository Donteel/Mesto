import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

describe("profile link preview", async () => {
  const { visualText } = await import("../../src/features/seo/profile-card");
  const { profilePreviewTitle, profileSearchTitle, profilePreviewImagePath } =
    await import("../../src/features/seo/profile-preview");

  it("reorders Hebrew lines for the left-to-right image renderer", () => {
    expect(visualText("שלום עולם")).toBe("םלוע םולש");
    expect(visualText("חיפה, עכו +2")).toBe("+2 וכע ,הפיח");
    expect(visualText("תיקון iPhone 15")).toBe("iPhone 15 ןוקית");
    expect(visualText("(בדיקה)")).toBe("(הקידב)");
  });

  it("leaves Russian and Latin lines as they are", () => {
    expect(visualText("Daniel Technical")).toBe("Daniel Technical");
    expect(visualText("Хайфа, Акко +2")).toBe("Хайфа, Акко +2");
  });

  it("names the specialty and area in the link title", () => {
    expect(
      profilePreviewTitle("Daniel", "Ремонт компьютеров", "Хайфа", "ru"),
    ).toBe("Daniel — ремонт компьютеров, Хайфа | Mesto");
    expect(profilePreviewTitle("דנה", "מניקור", null, "he")).toBe(
      "דנה — מניקור | Mesto",
    );
    expect(profilePreviewTitle("Анна", null, null, "ru")).toBe("Анна | Mesto");
  });

  it("shortens long titles for search results", () => {
    const title = (name: string, category: string, area: string, wide = true) =>
      profileSearchTitle(name, category, area, wide, "ru");
    expect(title("Daniel", "Ремонт компьютеров", "Хайфа", false)).toBe(
      "Daniel — ремонт компьютеров, Хайфа | Mesto",
    );
    expect(
      title("Daniel Technical", "Ремонт компьютеров и ноутбуков", "Израиль"),
    ).toBe("Daniel Technical — ремонт компьютеров и ноутбуков, Израиль");
    expect(
      title(
        'Art Studio "POSITIVE" Svetlana Muchkaev',
        "Рисование и творчество",
        "Израиль",
      ),
    ).toBe('Art Studio "POSITIVE" Svetlana Muchkaev — рисование и творчество');
    const long = title(
      "Очень длинное имя мастера ".repeat(5),
      "Уборка",
      "Яффо",
    );
    expect([...long].length).toBeLessThanOrEqual(65);
    expect(long.endsWith("…")).toBe(true);
  });

  it("versions the image URL", () => {
    expect(profilePreviewImagePath("anna", "he", "abc")).toBe(
      "/api/og/profile/anna?locale=he&v=abc",
    );
  });
});
