import { describe, expect, it } from "vitest";
import {
  draftSlug,
  profileCompletion,
} from "../../src/features/profiles/onboarding";

describe("profile onboarding", () => {
  it("generates an address only when omitted and leaves invalid explicit addresses for validation", () => {
    expect(draftSlug(" ", () => "01234567-89ab-cdef-0123-456789abcdef")).toBe(
      "profile-0123456789abcdef",
    );
    expect(draftSlug("anna-haifa")).toBe("anna-haifa");
    expect(draftSlug("bad slug")).toBe("bad slug");
    expect(draftSlug(null)).toBeNull();
  });
  it("counts only the four current publication requirements", () => {
    const empty = {
      displayName: " ",
      description: "",
      categoryCode: "",
      serviceCountry: false,
      serviceCities: [],
      serviceRegions: [],
    };
    expect(profileCompletion(empty)).toEqual([false, false, false, false]);
    expect(
      profileCompletion({
        ...empty,
        displayName: "אב",
        description: "עזרה",
        categoryCode: "beauty",
        serviceCountry: true,
      }),
    ).toEqual([true, true, true, true]);
    expect(
      profileCompletion({
        ...empty,
        displayName: "א",
        serviceCities: ["haifa"],
      }),
    ).toEqual([false, false, false, true]);
  });
});
