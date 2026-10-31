import { readVisitorCity } from "@/features/locations/public-data";
import { saveVisitorCity } from "@/features/locations/visitor-actions";
import { DEFAULT_VISITOR_CITY } from "@/features/locations/visitor";
import { siteOrigin } from "@/lib/site";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (
    request.headers.get("sec-fetch-site") === "cross-site" ||
    (origin &&
      origin !== new URL(request.url).origin &&
      origin !== siteOrigin())
  )
    return new Response(null, { status: 403 });
  try {
    if ((await readVisitorCity("ru")).hasPreference)
      return new Response(null, { status: 204 });
    return new Response(null, {
      status: (await saveVisitorCity(DEFAULT_VISITOR_CITY)) ? 204 : 503,
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
