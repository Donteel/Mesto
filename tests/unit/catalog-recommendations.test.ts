import { beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/public", async () => {
  const { createClient } = await import("@supabase/supabase-js");
  return {
    publicClient: () => createClient("http://catalog.test", "public-test-key"),
  };
});
import { readCatalog } from "@/features/catalog/data";
import { catalogSchema } from "@/features/catalog/schema";

const city = {
  code: "il-7700",
  name_ru: "Афула",
  name_he: "עפולה",
  region_code: "north",
};
const profile = {
  slug: "north-master",
  display_name: "North master",
  category_code: "beauty",
  description: "Hair",
  theme_color: "#000000",
  avatar_asset_id: null,
};
let exactCount = 0;
let regionalFailure = false;
let regionalCount = 1;
let countryCount = 0;
let correction: string | null = null;

beforeEach(() => {
  countryCount = 0;
  correction = null;
  exactCount = 0;
  regionalFailure = false;
  regionalCount = 1;
  vi.stubGlobal(
    "fetch",
    async (input: string | URL | Request, init?: RequestInit) => {
      const url = new URL(
        typeof input === "string" || input instanceof URL ? input : input.url,
      );
      let rows: unknown[] = [];
      let count = 0;
      if (url.pathname.endsWith("/cities")) rows = [city];
      else if (url.pathname.endsWith("/categories"))
        rows = [{ code: "beauty", name_ru: "Красота", name_he: "יופי" }];
      else if (url.pathname.endsWith("/rpc/catalog_search_correction"))
        return Response.json(correction);
      else if (url.pathname.endsWith("/rpc/search_catalog"))
        return new Response(null, {
          headers: { "content-range": `*/${countryCount}` },
        });
      else if (url.pathname.endsWith("/rpc/search_catalog_ranked")) {
        const args = init?.body
          ? JSON.parse(String(init.body))
          : Object.fromEntries(url.searchParams);
        if (args.city === "zone-north") {
          if (regionalFailure)
            return Response.json({ message: "offline" }, { status: 503 });
          // The regional fixture only matches when the original category and query survive.
          rows =
            args.category === "beauty" && args.search_text === "Hair"
              ? [profile]
              : [];
          count = rows.length ? regionalCount : 0;
        } else {
          count = exactCount;
          rows =
            exactCount && Number(url.searchParams.get("offset") ?? 0) === 0
              ? [profile]
              : [];
        }
        return Response.json(rows, {
          headers: {
            "content-range": `0-${Math.max(0, rows.length - 1)}/${count}`,
          },
        });
      }
      return Response.json(rows, {
        headers: {
          "content-range": `0-${Math.max(0, rows.length - 1)}/${rows.length}`,
        },
      });
    },
  );
});

const filters = (overrides = {}) =>
  catalogSchema.parse({
    city: "il-7700",
    category: "beauty",
    q: "Hair",
    ...overrides,
  });

it("offers same-category regional matches only after the city's total is zero", async () => {
  const result = await readCatalog(filters(), "ru");
  expect(result.profiles).toEqual([]);
  expect(result.count).toBe(0);
  expect(result.recommendations).toMatchObject({
    region: "north",
    profiles: [profile],
    count: 1,
  });
});

it("keeps exact matches without recommendations", async () => {
  exactCount = 1;
  const result = await readCatalog(filters(), "ru");
  expect(result.profiles).toEqual([profile]);
  expect(result.recommendations).toBeNull();
});

it.each(["", "zone-north", "unknown-city"])(
  "does not expand a country, region or unknown city (%s)",
  async (value) => {
    expect(
      (await readCatalog(filters({ city: value }), "ru")).recommendations,
    ).toBeNull();
  },
);

it("does not treat an empty later page as an empty city", async () => {
  exactCount = 15;
  const result = await readCatalog(filters({ page: "3" }), "ru");
  expect(result.profiles).toEqual([]);
  expect(result.recommendations).toBeNull();
});

it("keeps empty results usable when the regional request fails", async () => {
  regionalFailure = true;
  const result = await readCatalog(filters(), "he");
  expect(result.count).toBe(0);
  expect(result.recommendations).toMatchObject({
    region: "north",
    profiles: [],
    unavailable: true,
  });
});

it("does not suggest another category or drop the search text", async () => {
  expect(
    (await readCatalog(filters({ q: "No match" }), "ru")).recommendations,
  ).toBeNull();
});

it("retains regional totals for the link to all matching specialists", async () => {
  regionalCount = 35;
  expect((await readCatalog(filters(), "ru")).recommendations?.count).toBe(35);
});

it("tells how many masters the whole country has when a city is chosen", async () => {
  countryCount = 4;
  expect((await readCatalog(filters(), "ru")).countryCount).toBe(4);
  expect(
    (await readCatalog(filters({ city: "" }), "ru")).countryCount,
  ).toBeNull();
});

it("searches again with the corrected word only when nobody was found", async () => {
  correction = "Hair";
  const corrected = await readCatalog(filters({ q: "Hiar" }), "ru");
  expect(corrected.correctedQuery).toBe("Hair");
  expect(corrected.recommendations?.profiles).toEqual([profile]);
  exactCount = 1;
  expect(
    (await readCatalog(filters({ q: "Hiar" }), "ru")).correctedQuery,
  ).toBeNull();
});
