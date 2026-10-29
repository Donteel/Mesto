import { describe, expect, it } from "vitest";
import { accentText, summary } from "../../src/features/profiles/presentation";
import { publicationSchema } from "../../src/features/profiles/publication-schema";

describe("publication input", () => {
  it("validates intents and whole-number revisions", () => {
    expect(
      publicationSchema.parse({ intent: "publish", revision: "2" }),
    ).toEqual({ intent: "publish", revision: 2 });
    expect(
      publicationSchema.safeParse({ intent: "admin", revision: 2 }).success,
    ).toBe(false);
    expect(
      publicationSchema.safeParse({ intent: "publish", revision: "1.5" })
        .success,
    ).toBe(false);
    expect(
      publicationSchema.safeParse({ intent: "publish", revision: -1 }).success,
    ).toBe(false);
  });
});

describe("public presentation", () => {
  it("chooses readable text on both light and dark accents", () => {
    expect(accentText("#FFFFFF")).toBe("#000000");
    expect(accentText("#000000")).toBe("#ffffff");
    expect(accentText("#245C46")).toBe("#ffffff");
  });
  it("compacts and limits metadata without splitting Unicode characters", () => {
    expect(summary("  Привет\nשלום  ")).toBe("Привет שלום");
    expect([...summary("🙂".repeat(200))]).toHaveLength(160);
  });
});
