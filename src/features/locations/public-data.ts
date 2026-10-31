import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import type { Locale } from "@/i18n/config";
import { publicClient } from "@/lib/supabase/public";
import { readReferences } from "@/features/references/data";
import { visitorCity, VISITOR_CITY_COOKIE } from "./visitor";

export const readPublicCities = cache((locale: Locale) =>
  readReferences(publicClient(), "cities", locale),
);

export async function readVisitorCity(locale: Locale) {
  const cities = await readPublicCities(locale);
  const stored = (await cookies()).get(VISITOR_CITY_COOKIE)?.value;
  return {
    cities,
    code: visitorCity(
      stored,
      cities.map((city) => city.code),
    ),
  };
}
