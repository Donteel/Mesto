import { expect, it } from "vitest";
import { prepareChatAttempt } from "../../src/features/messages/attempt";

const first = "c1000000-0000-4000-8000-000000000001";
const fresh = "c1000000-0000-4000-8000-000000000002";
it("reuses a persisted attempt for the same payload after remount", () => {
  const saved = JSON.parse(
    JSON.stringify({
      nonce: first,
      text: "Hello",
      productId: null,
      name: null,
    }),
  );
  expect(prepareChatAttempt(saved, { text: "Hello" }, fresh).nonce).toBe(first);
});
it("never reuses an ambiguous attempt nonce for changed text, product or sender name", () => {
  const saved = { nonce: first, text: "Hello", productId: null, name: null };
  for (const payload of [
    { text: "Changed" },
    { text: "Hello", productId: first },
    { text: "Hello", name: "Анна" },
  ])
    expect(prepareChatAttempt(saved, payload, fresh).nonce).toBe(fresh);
});
