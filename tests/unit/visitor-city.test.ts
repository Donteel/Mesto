import { describe, expect, it } from "vitest";
import { visitorCity } from "../../src/features/locations/visitor";
import {
  nearestCity,
  nearbyCities,
} from "../../src/features/locations/geolocation";
import coordinates from "../../src/features/locations/coordinates.json";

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
  it("offers Afula near Dahi without treating nearest centres as town boundaries", () => {
    const codes = coordinates.points.map((point) => point[0] as string);
    const nearby = nearbyCities(32.62105, 35.34431, codes);
    expect(nearby[0]).toBe("il-475");
    expect(nearby).toContain("il-7700");
    expect(nearby.length).toBeLessThanOrEqual(10);
  });
});
