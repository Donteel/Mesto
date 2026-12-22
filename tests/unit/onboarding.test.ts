import { describe, expect, it } from "vitest";
import {
  draftSlug,
  profileCompletion,
  needsProfileSetup,
  setupStepSchema,
  profileCompleteness,
  setupBlockedAt,
  isProfileCreated,
} from "../../src/features/profiles/onboarding";

describe("profile onboarding", () => {
  it("resumes incomplete setup while leaving legacy and finished profiles in the editor", () => {
    expect(needsProfileSetup(null)).toBe(true);
    expect(needsProfileSetup({})).toBe(false);
    expect(needsProfileSetup({ onboardingStep: 0 })).toBe(true);
    expect(needsProfileSetup({ onboardingStep: 5 })).toBe(true);
    expect(needsProfileSetup({ onboardingStep: 6 })).toBe(false);
  });
  it("rejects malformed setup positions instead of coercing missing or fractional values", () => {
    for (const value of [null, "", "7", "1.5", "NaN", "-1"])
      expect(setupStepSchema.safeParse(value).success).toBe(false);
    expect(setupStepSchema.parse("1")).toBe(1);
    expect(setupStepSchema.parse("0")).toBe(0);
    expect(setupStepSchema.parse("6")).toBe(6);
  });
  it("counts enrichment independently of publication and suggests missing sections", () => {
    const basic = {
      displayName: "Анна",
      description: "",
      categoryCode: "",
      serviceCountry: false,
      serviceCities: [],
      serviceRegions: [],
      avatarUrl: null,
      coverUrl: null,
      workingHours: null,
      phone: "",
      whatsapp: "",
    };
    const result = profileCompleteness(basic);
    expect(result.percent).toBe(14);
    expect(result.missing).toEqual([
      "avatar",
      "cover",
      "description",
      "categoryCode",
      "serviceArea",
      "contacts",
    ]);
    expect(
      profileCompleteness({
        ...basic,
        description: "Услуги",
        categoryCode: "beauty",
        serviceCountry: true,
      }).percent,
    ).toBe(57);
    expect(
      profileCompleteness({
        ...basic,
        description: "Услуги",
        categoryCode: "beauty",
        serviceCountry: true,
        avatarUrl: "/avatar",
        coverUrl: "/cover",
        whatsapp: "+972501234567",
      }).percent,
    ).toBe(100);
  });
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
  it("does not open screens past an empty category or service area", () => {
    const empty = {
      categoryCode: "",
      serviceCountry: false,
      serviceCities: [],
      serviceRegions: [],
    };
    expect([0, 1, 2].map((step) => setupBlockedAt(step, empty))).toEqual([
      null,
      null,
      null,
    ]);
    expect(setupBlockedAt(3, empty)).toBe(2);
    const categorized = { ...empty, categoryCode: "beauty" };
    expect(setupBlockedAt(3, categorized)).toBeNull();
    expect(setupBlockedAt(4, categorized)).toBe(3);
    const ready = { ...categorized, serviceCities: ["haifa"] };
    expect(setupBlockedAt(6, ready)).toBeNull();
    expect(isProfileCreated({ ...empty, onboardingStep: 2 })).toBe(false);
    expect(isProfileCreated({ ...categorized, onboardingStep: 3 })).toBe(false);
    expect(isProfileCreated({ ...ready, onboardingStep: 4 })).toBe(true);
    // Finished and older pages stay as they are.
    expect(isProfileCreated({ ...empty, onboardingStep: 6 })).toBe(true);
    expect(isProfileCreated(empty)).toBe(true);
  });
});
