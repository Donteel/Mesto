import type { ServiceArea } from "../locations/schema";

export function draftSlug(value: unknown, uuid = () => crypto.randomUUID()) {
  return typeof value === "string" && !value.trim()
    ? `profile-${uuid().replaceAll("-", "").slice(0, 16)}`
    : value;
}

export function profileCompletion(
  value: ServiceArea & {
    displayName: string;
    description: string;
    categoryCode: string;
  },
) {
  return [
    [...value.displayName.trim()].length >= 2,
    Boolean(value.description.trim()),
    Boolean(value.categoryCode),
    value.serviceCountry ||
      value.serviceCities.length > 0 ||
      value.serviceRegions.length > 0,
  ];
}
