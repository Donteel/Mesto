import { expect, it } from "vitest";
import { categorySchema } from "../../src/features/admin/categories/schema";

const valid = {
  code: "new-service",
  nameRu: " Услуга ",
  nameHe: " שירות ",
  active: "true",
  revision: "0",
};
it("requires bilingual names and a stable bounded ASCII code", () => {
  expect(categorySchema.parse(valid)).toEqual({
    ...valid,
    nameRu: "Услуга",
    nameHe: "שירות",
    active: true,
    revision: 0,
  });
  for (const fields of [
    { code: "A" },
    { code: "услуга" },
    { code: "a" },
    { code: "a".repeat(61) },
    { nameRu: " " },
    { nameHe: "" },
    { nameRu: "a".repeat(121) },
    { active: "yes" },
    { revision: "-1" },
    { revision: "1.5" },
    { revision: "2147483647" },
  ]) {
    expect(categorySchema.safeParse({ ...valid, ...fields }).success).toBe(
      false,
    );
  }
  expect(
    categorySchema.parse({ ...valid, active: "false", revision: "5" }).active,
  ).toBe(false);
});
