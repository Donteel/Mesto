import { expect, it } from "vitest";
import {
  startMessageSchema,
  chatActionSchema,
} from "../../src/features/messages/schema";
import { authDestination } from "../../src/features/auth/redirect";
const nonce = "b0000000-0000-4000-8000-000000000001";
it("validates contact targets, sender labels and bounded text without accepting identity overrides", () => {
  const good = {
    profile: "anna-haifa",
    name: "  Анна  ",
    text: " שלום ",
    nonce,
  };
  expect(startMessageSchema.parse(good)).toMatchObject({
    name: "Анна",
    text: "שלום",
  });
  for (const input of [
    { ...good, text: " " },
    { ...good, text: "x".repeat(2001) },
    { ...good, name: "A\nB" },
    { ...good, profile: "https://evil.test" },
    { ...good, sender_id: nonce },
    { ...good, nonce: "bad" },
  ])
    expect(startMessageSchema.safeParse(input).success).toBe(false);
  expect(
    chatActionSchema.safeParse({
      intent: "read",
      messageId: Number.MAX_SAFE_INTEGER + 1,
    }).success,
  ).toBe(false);
  expect(
    chatActionSchema.safeParse({
      intent: "send",
      text: "Hello",
      nonce,
      sender_id: nonce,
    }).success,
  ).toBe(false);
});
it("allows only exact local chat return paths after sign in", () => {
  for (const path of [
    `/ru/messages`,
    `/ru/messages/${nonce}`,
    "/ru/messages/new?profile=anna-haifa",
  ])
    expect(authDestination(path, "ru")).toBe(path);
  for (const path of [
    "//evil.test",
    "https://evil.test",
    "/ru/messages/new?profile=anna&next=//evil.test",
    "/ru/messages/new?profile=%2f%2fevil.test",
    "/he/messages",
    "/ru/messages/new?profile=anna#external",
  ])
    expect(authDestination(path, "ru")).toBe("/ru");
});
