import { isLocale } from "@/i18n/config";
import { readPublicCities } from "@/features/locations/public-data";
import type { LocationOption } from "@/features/locations/schema";

type Context = { params: Promise<{ locale: string }> };

/**
 * The full city list for the city pickers. Pages carry only the chosen city;
 * the browser fetches this once and keeps it, which keeps every page small.
 */
export async function GET(_request: Request, { params }: Context) {
  const { locale } = await params;
  if (!isLocale(locale)) return new Response(null, { status: 404 });
  try {
    const cities = await readPublicCities(locale);
    const options: LocationOption[] = cities.map((city) => ({
      code: city.code,
      label: locale === "ru" ? city.name_ru : city.name_he,
      search: `${city.name_ru} ${city.name_he} ${city.name_en ?? ""}`,
      region: city.region_code ?? undefined,
    }));
    return Response.json(options, {
      headers: {
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return Response.json(
      { error: "unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
