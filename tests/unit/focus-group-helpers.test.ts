import { describe, expect, it } from "vitest";
import { slugFromName } from "../../src/features/profiles/onboarding";
import { formatPhone } from "../../src/lib/utils";

describe("slugFromName", () => {
  it("transliterates Russian and Hebrew names", () => {
    expect(slugFromName("Анна Маникюр")).toBe("anna-manikyur");
    expect(slugFromName("Специалист тест")).toBe("spetsialist-test");
    expect(slugFromName("Lova dance studio")).toBe("lova-dance-studio");
    expect(slugFromName("שרה כהן")).toBe("shrh-khn");
  });
  it("gives up on names that are too short", () => {
    expect(slugFromName("Я")).toBeNull();
    expect(slugFromName("!!")).toBeNull();
  });
});

describe("formatPhone", () => {
  it("formats Israeli numbers", () => {
    expect(formatPhone("+972533331957")).toBe("053-333-1957");
    expect(formatPhone("0533331957")).toBe("053-333-1957");
    expect(formatPhone("+97236123456")).toBe("03-612-3456");
  });
  it("leaves other numbers alone", () => {
    expect(formatPhone("+79161234567")).toBe("+79161234567");
  });
});
