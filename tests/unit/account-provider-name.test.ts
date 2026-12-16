import { describe, expect, it } from "vitest";
import { providerName } from "@/features/account/schema";

describe("providerName", () => {
  it("takes the Google full name, then name", () => {
    expect(providerName({ full_name: " Анна Коэн ", name: "x" })).toBe(
      "Анна Коэн",
    );
    expect(providerName({ name: "Dana" })).toBe("Dana");
  });
  it("returns empty text without a usable name", () => {
    expect(providerName(undefined)).toBe("");
    expect(providerName({ full_name: "   ", name: 5 })).toBe("");
  });
  it("drops control characters and keeps at most 80 characters", () => {
    expect(providerName({ full_name: "A\u0000na" })).toBe("Ana");
    expect(providerName({ full_name: "я".repeat(100) })).toHaveLength(80);
  });
});
