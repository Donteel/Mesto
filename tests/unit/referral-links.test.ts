import { describe, expect, it } from "vitest";
import {
  israelDaysAgo,
  israelMidnight,
  periodBounds,
  saveLinkSchema,
} from "@/features/referrals/schema";
import { referralCode, referralVisitor } from "@/features/referrals/cookie";

describe("referral link codes", () => {
  it("normalises valid codes and rejects anything else", () => {
    expect(referralCode(" Anna7 ")).toBe("anna7");
    expect(referralCode("ab")).toBeNull();
    expect(referralCode("a-b-c")).toBeNull();
    expect(referralCode("x".repeat(25))).toBeNull();
    expect(referralCode(undefined)).toBeNull();
  });
  it("accepts only random visitor ids", () => {
    expect(referralVisitor("abcDEF123_-abcdefgh")).toBe("abcDEF123_-abcdefgh");
    expect(referralVisitor("short")).toBeNull();
    expect(referralVisitor("bad value with spaces!!")).toBeNull();
  });
  it("lets the admin leave the address empty", () => {
    const parsed = saveLinkSchema.parse({ name: " Facebook ", code: "" });
    expect(parsed).toMatchObject({ name: "Facebook", code: undefined });
    expect(saveLinkSchema.parse({ name: "x", code: "FB2026" }).code).toBe(
      "fb2026",
    );
    expect(saveLinkSchema.safeParse({ name: "x", code: "a b" }).success).toBe(
      false,
    );
  });
});

describe("periods in Israel time", () => {
  it("uses Israel midnight in winter and summer", () => {
    expect(israelMidnight("2026-12-01")).toBe("2026-11-30T22:00:00.000Z");
    expect(israelMidnight("2026-07-01")).toBe("2026-06-30T21:00:00.000Z");
  });
  it("includes the whole last day", () => {
    expect(periodBounds({ from: "2026-12-01", to: "2026-12-31" })).toEqual({
      period_start: "2026-11-30T22:00:00.000Z",
      period_end: "2026-12-31T22:00:00.000Z",
    });
    expect(periodBounds({})).toEqual({
      period_start: undefined,
      period_end: undefined,
    });
  });
  it("counts days back from today in Israel", () => {
    expect(israelDaysAgo(6, new Date("2026-12-16T23:30:00Z"))).toBe(
      "2026-12-11",
    );
  });
});
