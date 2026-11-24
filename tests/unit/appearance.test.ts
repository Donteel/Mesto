import { describe, it, expect } from "vitest";
import {
  palettes,
  paletteForColor,
  isPalette,
} from "../../src/features/appearance/palettes";
describe("profile palette compatibility", () => {
  it("preserves all named colors regardless of hex casing", () => {
    expect(palettes).toHaveLength(6);
    for (const p of palettes)
      expect(paletteForColor(p.color.toLowerCase()).id).toBe(p.id);
  });
  it("maps legacy custom colors without changing stored data", () => {
    expect(paletteForColor("#A0522D").id).toBe("autumn");
    expect(paletteForColor("invalid").id).toBe("tea");
    expect(isPalette("cream")).toBe(true);
    expect(isPalette("invalid")).toBe(false);
  });
});
