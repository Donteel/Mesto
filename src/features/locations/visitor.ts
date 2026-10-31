export const VISITOR_CITY_COOKIE = "mesto-city";
export const DEFAULT_VISITOR_CITY = "tel-aviv";

export function visitorCity(value: string | undefined, activeCodes: string[]) {
  return value && activeCodes.includes(value) ? value : DEFAULT_VISITOR_CITY;
}
