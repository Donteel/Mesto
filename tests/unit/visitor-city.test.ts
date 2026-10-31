import { describe, expect, it } from "vitest";
import { visitorCity } from "../../src/features/locations/visitor";
import { nearestCity } from "../../src/features/locations/geolocation";

describe("visitor city", () => {
  it("uses Tel Aviv for a new guest or an invalid saved preference", () => {
    for (const value of [undefined, "", "not-a-city", "zone-north", "<script>"])
      expect(visitorCity(value, ["tel-aviv", "haifa"])).toBe("tel-aviv");
    expect(visitorCity("haifa", ["tel-aviv", "haifa"])).toBe("haifa");
  });
  it("resolves local CBS coordinates without a geocoding request", () => {
    const active = ["tel-aviv", "haifa", "jerusalem"];
    expect(nearestCity(32.07638, 34.78933, active)).toBe("tel-aviv");
    expect(nearestCity(32.80375, 35.00928, active)).toBe("haifa");
    expect(nearestCity(31.78379, 35.22049, active)).toBe("jerusalem");
    expect(nearestCity(32.80375, 35.00928, ["tel-aviv"])).toBeUndefined();
    expect(nearestCity(51.5, -0.1, active)).toBeUndefined();
    expect(nearestCity(NaN, 35, active)).toBeUndefined();
  });
});
