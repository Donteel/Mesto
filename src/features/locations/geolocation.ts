import coordinates from "./coordinates.json";

// Position stays in the browser. These locality centres are public CBS data.
export function nearbyCities(
  latitude: number,
  longitude: number,
  activeCodes: string[],
) {
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < 29.4 ||
    latitude > 33.4 ||
    longitude < 34.2 ||
    longitude > 35.95
  )
    return [];
  const allowed = new Set(activeCodes);
  const candidates: { code: string; distance: number }[] = [];
  const rad = (value: number) => (value * Math.PI) / 180;
  for (const point of coordinates.points) {
    const [code, lat, lon] = point as [string, number, number];
    if (!allowed.has(code)) continue;
    const a =
      Math.sin(rad(lat - latitude) / 2) ** 2 +
      Math.cos(rad(latitude)) *
        Math.cos(rad(lat)) *
        Math.sin(rad(lon - longitude) / 2) ** 2;
    const km = 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(a)));
    if (km < 15) candidates.push({ code, distance: km });
  }
  return candidates
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 10)
    .map((candidate) => candidate.code);
}

export function nearestCity(
  latitude: number,
  longitude: number,
  activeCodes: string[],
) {
  return nearbyCities(latitude, longitude, activeCodes)[0];
}
