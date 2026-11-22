import { expect, it, vi } from "vitest";
import { discardFailedNewsUpload } from "../../src/features/news/upload-cleanup";
it("does not delete bytes when upload finish committed but its response failed", async () => {
  const store = {
    claimPending: vi.fn(async () => null),
    removeObject: vi.fn(async () => true),
    forget: vi.fn(async () => {}),
  };
  await discardFailedNewsUpload("asset", store);
  expect(store.removeObject).not.toHaveBeenCalled();
  expect(store.forget).not.toHaveBeenCalled();
});
it("claims pending metadata before removing bytes and retains failed removals for retry", async () => {
  const calls: string[] = [];
  const store = {
    claimPending: async () => {
      calls.push("claim");
      return { object_path: "asset.webp" };
    },
    removeObject: async () => {
      calls.push("remove");
      return false;
    },
    forget: async () => {
      calls.push("forget");
    },
  };
  await discardFailedNewsUpload("asset", store);
  expect(calls).toEqual(["claim", "remove"]);
});
