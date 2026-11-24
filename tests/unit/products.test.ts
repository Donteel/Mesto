import { expect, it } from "vitest";
import { priceSchema, productSchema } from "../../src/features/products/schema";
it("converts prices to integer agorot without rounding or losing cents", () => {
  expect(priceSchema.parse("123.45")).toBe(12345);
  expect(priceSchema.parse(" 10,5 ")).toBe(1050);
  expect(priceSchema.parse("0.01")).toBe(1);
  expect(priceSchema.parse("0")).toBe(0);
  expect(priceSchema.parse("999999.99")).toBe(99999999);
  for (const price of [
    "",
    "-1",
    "1.001",
    "1e3",
    "Infinity",
    "1000000",
    "1,2.3",
  ])
    expect(priceSchema.safeParse(price).success).toBe(false);
});
it("validates required product fields and rejects forged revisions and identifiers", () => {
  const valid = {
    revision: "1",
    name: " Item ",
    description: "Description",
    price: "12.50",
  };
  expect(productSchema.parse(valid).name).toBe("Item");
  for (const change of [
    { name: " " },
    { name: "x".repeat(121) },
    { description: "x".repeat(2001) },
    { revision: "0" },
    { id: "forged" },
  ])
    expect(productSchema.safeParse({ ...valid, ...change }).success).toBe(
      false,
    );
});
