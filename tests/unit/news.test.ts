import { describe, expect, it } from "vitest";
import {
  newsSchema,
  newsIdSchema,
  newsPageSchema,
  newsManagementSchema,
} from "../../src/features/news/schema";
import { localizeNews } from "../../src/features/news/presentation";
const complete = {
  titleRu: "Новость",
  bodyRu: "Русский текст",
  titleHe: "חדשות",
  bodyHe: "טקסט בעברית",
  intent: "publish",
};
describe("bilingual news", () => {
  it("requires both complete versions only when publishing", () => {
    expect(newsSchema.safeParse(complete).success).toBe(true);
    for (const field of ["titleRu", "bodyRu", "titleHe", "bodyHe"]) {
      expect(
        newsSchema.safeParse({ ...complete, [field]: " \n" }).success,
      ).toBe(false);
      expect(
        newsSchema.safeParse({ ...complete, [field]: "", intent: "draft" })
          .success,
      ).toBe(true);
    }
  });
  it("allows partial Russian or Hebrew drafts, but no empty drafts", () => {
    expect(
      newsSchema.safeParse({ titleRu: "Привет", intent: "draft" }).success,
    ).toBe(true);
    expect(
      newsSchema.safeParse({ bodyHe: "טיוטה", intent: "draft" }).success,
    ).toBe(true);
    expect(newsSchema.safeParse({ intent: "draft" }).success).toBe(false);
    expect(
      newsSchema.safeParse({ bodyHe: " \n", intent: "draft" }).success,
    ).toBe(false);
  });
  it("trims both languages and preserves paragraphs", () => {
    const result = newsSchema.parse({
      ...complete,
      titleRu: "  Новость  ",
      bodyHe: "  שלום\n\nעולם  ",
    });
    expect(result.titleRu).toBe("Новость");
    expect(result.bodyHe).toBe("שלום\n\nעולם");
  });
  it("bounds every translated field", () => {
    for (const field of ["titleRu", "titleHe"])
      expect(
        newsSchema.safeParse({ ...complete, [field]: "x".repeat(181) }).success,
      ).toBe(false);
    for (const field of ["bodyRu", "bodyHe"])
      expect(
        newsSchema.safeParse({ ...complete, [field]: "x".repeat(20001) })
          .success,
      ).toBe(false);
    expect(
      newsSchema.safeParse({
        ...complete,
        titleRu: "x".repeat(180),
        titleHe: "x".repeat(180),
        bodyRu: "x".repeat(20000),
        bodyHe: "x".repeat(20000),
      }).success,
    ).toBe(true);
  });
  it("returns only the selected translation with unchanged identity and legacy fallback", () => {
    const post = {
      id: "same-id",
      title: "Новость",
      body: "Русский",
      title_he: "חדשות",
      body_he: "עברית",
    };
    expect(localizeNews(post, "ru")).toEqual({
      id: "same-id",
      title: "Новость",
      body: "Русский",
    });
    expect(localizeNews(post, "he")).toEqual({
      id: "same-id",
      title: "חדשות",
      body: "עברית",
    });
    expect(localizeNews({ ...post, title_he: "", body_he: "" }, "he")).toEqual({
      id: "same-id",
      title: "Новость",
      body: "Русский",
    });
  });
  it("validates ids, revisions, actions and bounded pagination", () => {
    expect(newsIdSchema.safeParse("../admin").success).toBe(false);
    expect(
      newsIdSchema.safeParse("a0000000-0000-4000-8000-000000000001").success,
    ).toBe(true);
    for (const revision of [-1, 1.2, NaN])
      expect(
        newsManagementSchema.safeParse({ revision, operation: "delete" })
          .success,
      ).toBe(false);
    expect(
      newsSchema.safeParse({ ...complete, intent: "delete" }).success,
    ).toBe(false);
    expect(newsPageSchema.parse(undefined)).toBe(1);
    expect(newsPageSchema.parse("2")).toBe(2);
    for (const page of ["0", "-1", "1.5", "10001", ["2"]])
      expect(newsPageSchema.safeParse(page).success).toBe(false);
  });
});
