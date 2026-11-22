import { expect, it } from "vitest";
import { newsImageInput } from "../../src/features/news/image-input";
it("accepts only one file and valid news/revision metadata", () => {
  const form = new FormData();
  form.set("file", new File(["fake"], "test.png", { type: "image/png" }));
  form.set("newsId", "a0000000-0000-4000-8000-000000000001");
  form.set("revision", "0");
  expect(newsImageInput(form).revision).toBe(0);
  form.append("revision", "1");
  expect(() => newsImageInput(form)).toThrow();
  form.delete("revision");
  form.set("revision", "-1");
  expect(() => newsImageInput(form)).toThrow();
  form.set("revision", "1");
  form.set("newsId", "../other");
  expect(() => newsImageInput(form)).toThrow();
});
