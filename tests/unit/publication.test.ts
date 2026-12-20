import { describe, expect, it } from "vitest";
import { accentText, summary } from "../../src/features/profiles/presentation";
import {
  publicationGaps,
  publicationSchema,
} from "../../src/features/profiles/publication-schema";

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

describe("publication requirements", () => {
  const complete = {
    display_name: "Анна",
    description: "Маникюр",
    category_code: "nails",
    categoryActive: true,
    service_country: false,
    service_city_codes: ["il-5000"],
    service_region_codes: [],
    phone: "+972501234567",
  };
  it("names exactly the saved fields that block publication", () => {
    expect(publicationGaps(complete)).toEqual([]);
    expect(
      publicationGaps({
        ...complete,
        display_name: " А ",
        category_code: null,
        service_city_codes: [],
      }),
    ).toEqual(["displayName", "categoryCode", "serviceArea"]);
    expect(publicationGaps({ ...complete, description: "   " })).toEqual([
      "description",
    ]);
    expect(publicationGaps({ ...complete, phone: "", whatsapp: " " })).toEqual([
      "contacts",
    ]);
  });
  it("reports a hidden category and a withdrawn city", () => {
    expect(publicationGaps({ ...complete, categoryActive: false })).toEqual([
      "categoryCode",
    ]);
    expect(publicationGaps({ ...complete, staleArea: true })).toEqual([
      "serviceArea",
    ]);
    expect(
      publicationGaps({
        ...complete,
        service_country: true,
        service_city_codes: [],
      }),
    ).toEqual([]);
  });
});
