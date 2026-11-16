import { describe, expect, it } from "vitest";
import {
  newsSchema,
  newsIdSchema,
  newsPageSchema,
  newsManagementSchema,
} from "../../src/features/news/schema";

describe("news validation", () => {
  it("trims text and accepts Russian, Hebrew, and paragraph breaks", () => {
    expect(
      newsSchema.parse({
        title: "  חדשות  ",
        body: "  Новости\n\nעוד  ",
        intent: "draft",
      }),
    ).toEqual({ title: "חדשות", body: "Новости\n\nעוד", intent: "draft" });
  });
  it("rejects blank or oversized titles and bodies", () => {
    for (const title of [" ", "x".repeat(181)])
      expect(
        newsSchema.safeParse({ title, body: "Text", intent: "publish" })
          .success,
      ).toBe(false);
    for (const body of ["\n ", "x".repeat(20001)])
      expect(
        newsSchema.safeParse({ title: "Title", body, intent: "publish" })
          .success,
      ).toBe(false);
    expect(
      newsSchema.safeParse({
        title: "x".repeat(180),
        body: "x".repeat(20000),
        intent: "publish",
      }).success,
    ).toBe(true);
  });
  it("validates ids, revisions and explicit actions", () => {
    expect(newsIdSchema.safeParse("../../admin").success).toBe(false);
    expect(
      newsIdSchema.safeParse("a0000000-0000-4000-8000-000000000001").success,
    ).toBe(true);
    for (const revision of [-1, 1.2, NaN])
      expect(
        newsManagementSchema.safeParse({ revision, operation: "delete" })
          .success,
      ).toBe(false);
    expect(
      newsManagementSchema.safeParse({ revision: 1, operation: "allow" })
        .success,
    ).toBe(false);
    expect(
      newsSchema.safeParse({ title: "Title", body: "Text", intent: "delete" })
        .success,
    ).toBe(false);
  });
  it("bounds pagination and rejects arrays", () => {
    expect(newsPageSchema.parse(undefined)).toBe(1);
    expect(newsPageSchema.parse("2")).toBe(2);
    for (const page of ["0", "-1", "1.5", "10001", ["2"]])
      expect(newsPageSchema.safeParse(page).success).toBe(false);
  });
});
