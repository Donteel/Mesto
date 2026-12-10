import { beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { from } = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/lib/supabase/public", () => ({ publicClient: () => ({ from }) }));

import {
  forgetPublicReferences,
  readPublicReferences,
  readReferences,
} from "@/features/references/data";

const TOTAL = 250;
const rows = Array.from({ length: TOTAL }, (_, i) => ({
  code: `c${String(i).padStart(3, "0")}`,
  name_ru: `Город ${i}`,
  name_he: `עיר ${i}`,
}));
let inFlight = 0;
let maxInFlight = 0;

function table() {
  return {
    select: () => ({
      eq: () => ({
        order: () => ({
          order: () => ({
            range: async (start: number, end: number) => {
              inFlight += 1;
              maxInFlight = Math.max(maxInFlight, inFlight);
              await new Promise((resolve) => setTimeout(resolve, 5));
              inFlight -= 1;
              return {
                data: rows.slice(start, end + 1),
                error: null,
                count: TOTAL,
              };
            },
          }),
        }),
      }),
    }),
  };
}

beforeEach(() => {
  from.mockReset();
  from.mockImplementation(table);
  inFlight = 0;
  maxInFlight = 0;
  forgetPublicReferences();
});

it("reads every page and asks for the pages after the first at once", async () => {
  const result = await readReferences(
    { from } as unknown as Parameters<typeof readReferences>[0],
    "cities",
    "ru",
  );
  expect(result.map((row) => row.code)).toEqual(rows.map((row) => row.code));
  expect(from).toHaveBeenCalledTimes(3);
  expect(maxInFlight).toBe(2);
});

it("keeps public reference lists between requests until they are forgotten", async () => {
  const first = await readPublicReferences("categories", "he");
  first.reverse();
  const second = await readPublicReferences("categories", "he");
  expect(second[0].code).toBe("c000");
  expect(from).toHaveBeenCalledTimes(3);
  forgetPublicReferences("categories");
  await readPublicReferences("categories", "he");
  expect(from).toHaveBeenCalledTimes(6);
});

it("does not keep a failed read", async () => {
  from.mockImplementationOnce(() => {
    throw new Error("offline");
  });
  await expect(readPublicReferences("cities", "ru")).rejects.toThrow();
  await expect(readPublicReferences("cities", "ru")).resolves.toHaveLength(
    TOTAL,
  );
});
