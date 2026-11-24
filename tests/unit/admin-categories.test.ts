import { expect, it } from "vitest";
import { categorySchema } from "../../src/features/admin/categories/schema";
import { catalogSchema } from "../../src/features/catalog/schema";
import { draftSchema } from "../../src/features/profiles/schema";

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

it("accepts digit-leading category codes in administration, profiles and catalog", () => {
  expect(
    categorySchema.safeParse({ ...valid, code: "3d-printing" }).success,
  ).toBe(true);
  expect(catalogSchema.safeParse({ category: "3d-printing" }).success).toBe(
    true,
  );
  // Inspect the field through the real draft schema without constructing unrelated profile data.
  expect(draftSchema.shape.categoryCode.safeParse("3d-printing").success).toBe(
    true,
  );
  for (const code of [
    "-service",
    "3D-printing",
    "3d printing",
    "3d_printing",
  ]) {
    expect(categorySchema.safeParse({ ...valid, code }).success).toBe(false);
  }
  expect(catalogSchema.safeParse({ city: "3d-printing" }).success).toBe(false);
});
