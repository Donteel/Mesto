import { expect, it } from "vitest";
import { authDestination } from "../../src/features/auth/redirect";
import {
  startMessageSchema,
  chatActionSchema,
} from "../../src/features/messages/schema";
const productId = "b3000000-0000-4000-8000-000000000001";
const nonce = "b4000000-0000-4000-8000-000000000001";
it.each(["ru", "he"] as const)(
  "keeps the product through authentication (%s)",
  (locale) => {
    const first = `/${locale}/messages/new?profile=seller&product=${productId}`;
    const existing = `/${locale}/messages/${nonce}?product=${productId}`;
    expect(authDestination(first, locale)).toBe(first);
    expect(authDestination(existing, locale)).toBe(existing);
  },
);
it("rejects malicious or unrelated product return parameters", () => {
  for (const value of [
    `/ru/messages/new?profile=seller&product=https://evil.test`,
    `/ru/messages/new?profile=seller&product=${productId}&next=https://evil.test`,
    `/ru/messages/${nonce}?product=%2f%2fevil.test`,
    `/ru/messages/${nonce}?product=${productId}#fragment`,
    `/he/messages/${nonce}?product=${productId}`,
  ])
    expect(authDestination(value, "ru")).toBe("/ru");
});
it("accepts a product identifier for new conversations", () => {
  expect(
    startMessageSchema.safeParse({
      profile: "seller",
      name: "Buyer",
      text: "Hello",
      nonce,
      productId,
    }).success,
  ).toBe(true);
});
it("accepts a product identifier in an existing conversation", () => {
  expect(
    chatActionSchema.safeParse({
      intent: "send",
      text: "Hello",
      nonce,
      productId,
    }).success,
  ).toBe(true);
});
it("rejects malformed product IDs and caller-supplied snapshots", () => {
  expect(
    chatActionSchema.safeParse({
      intent: "send",
      text: "Hello",
      nonce,
      productId: "wrong",
    }).success,
  ).toBe(false);
  expect(
    chatActionSchema.safeParse({
      intent: "send",
      text: "Hello",
      nonce,
      product: { name: "Fake", price_agorot: 1 },
    }).success,
  ).toBe(false);
});
