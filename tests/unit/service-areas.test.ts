import { describe, expect, it } from "vitest";
import { serviceAreaSchema } from "../../src/features/locations/schema";
describe("service areas", () => {
  it("keeps legacy profiles scoped to their main city", () => {
    expect(serviceAreaSchema.parse({})).toEqual({
      serviceCountry: false,
      serviceCities: [],
      serviceRegions: [],
    });
  });
  it("accepts multiple cities, zones and nationwide coverage", () => {
    expect(
      serviceAreaSchema.parse({
        serviceCountry: true,
        serviceCities: ["haifa", "il-7600"],
        serviceRegions: ["north", "south"],
      }).serviceCities,
    ).toHaveLength(2);
  });
  it("rejects duplicates, unknown regions, malformed codes and excessive lists", () => {
    for (const input of [
      { serviceCities: ["haifa", "haifa"] },
      { serviceRegions: ["north", "north"] },
      { serviceRegions: ["missing"] },
      { serviceCities: ["<script>"] },
      { serviceCities: Array.from({ length: 1301 }, (_, i) => `il-${i}`) },
      { serviceCountry: "true" },
    ])
      expect(serviceAreaSchema.safeParse(input).success).toBe(false);
  });
});
