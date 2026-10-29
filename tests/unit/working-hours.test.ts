import { describe, expect, it } from "vitest";
import {
  workingHoursSchema,
  defaultHours,
} from "../../src/features/hours/schema";
describe("working hours", () => {
  it("accepts unspecified, weekly hours and seven closed days", () => {
    expect(workingHoursSchema.parse(null)).toBeNull();
    expect(workingHoursSchema.parse(defaultHours())).toHaveLength(7);
    expect(workingHoursSchema.safeParse(Array(7).fill(null)).success).toBe(
      true,
    );
  });
  it("rejects malformed clocks, reversed/empty intervals and unexpected keys", () => {
    for (const day of [
      { open: "25:00", close: "26:00" },
      { open: "09:60", close: "18:00" },
      { open: "9:00", close: "18:00" },
      { open: "18:00", close: "09:00" },
      { open: "09:00", close: "09:00" },
      { open: "09:00", close: "18:00", extra: true },
    ])
      expect(
        workingHoursSchema.safeParse([day, ...Array(6).fill(null)]).success,
      ).toBe(false);
  });
  it("requires exactly seven days", () => {
    for (const input of [[], Array(6).fill(null), Array(8).fill(null), {}])
      expect(workingHoursSchema.safeParse(input).success).toBe(false);
  });
});
