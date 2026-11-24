import { describe, expect, it } from "vitest";
import {
  canonicalNewsDocument,
  legacyNewsDocument,
  newsDocumentText,
  newsDocumentAssetIds,
  parseNewsDocument,
} from "../../src/features/news/document";
import { localizeNews } from "../../src/features/news/presentation";
import { newsDocumentFormSchema } from "../../src/features/news/schema";
const assetId = "a0000000-0000-4000-8000-000000000001";
const paragraph = (text: string) => ({
  type: "paragraph",
  content: [{ type: "text", text }],
});
const image = {
  type: "newsImage",
  attrs: { assetId, width: 1200, height: 800, caption: "Подпись", alt: "Фото" },
};
const doc = (content: unknown[]) => ({ version: 1, type: "doc", content });
describe("news document", () => {
  it("keeps long legacy news editable within the document node limit", () => {
    const body = Array(501).fill("Legacy paragraph").join("\n\n");
    expect(newsDocumentText(parseNewsDocument(legacyNewsDocument(body)))).toBe(
      body,
    );
  });
  it("canonicalizes Tiptap ordered-list defaults before validation", () => {
    const value = canonicalNewsDocument({
      type: "doc",
      content: [
        {
          type: "orderedList",
          attrs: { start: 1, type: null },
          content: [{ type: "listItem", content: [paragraph("First")] }],
        },
      ],
    });
    expect(value.content[0].attrs).toEqual({ start: 1 });
    expect(newsDocumentText(value)).toBe("First");
  });
  it("selects the same document language as the public text", () => {
    const ru = doc([paragraph("Русский")]),
      he = doc([paragraph("עברית")]);
    const post = {
      title: "RU",
      body: "Русский",
      title_he: "HE",
      body_he: "עברית",
      document_ru: ru,
      document_he: he,
    };
    expect(localizeNews(post, "he")).toEqual({
      title: "HE",
      body: "עברית",
      document: he,
    });
    expect(localizeNews({ ...post, title_he: "", body_he: "" }, "he")).toEqual({
      title: "RU",
      body: "Русский",
      document: ru,
    });
  });
  it("requires both texts at publication and ignores image captions as body text", () => {
    const input = {
      titleRu: "Title",
      titleHe: "כותרת",
      documentRu: JSON.stringify(doc([paragraph("Body")])),
      documentHe: JSON.stringify(doc([image])),
      intent: "publish",
    };
    expect(newsDocumentFormSchema.safeParse(input).success).toBe(false);
    expect(
      newsDocumentFormSchema.safeParse({ ...input, intent: "draft" }).success,
    ).toBe(true);
    expect(
      newsDocumentFormSchema.safeParse({
        ...input,
        documentHe: JSON.stringify(doc([paragraph("תוכן")])),
      }).success,
    ).toBe(true);
  });
  it("preserves legacy text, newlines and literal HTML", () => {
    const text = "Первый\nабзац\n\n<script>alert(1)</script>";
    expect(newsDocumentText(legacyNewsDocument(text))).toBe(text);
    expect(newsDocumentText(legacyNewsDocument(""))).toBe("");
  });
  it("keeps inline images in order but out of the article summary", () => {
    const value = parseNewsDocument(
      doc([paragraph("До"), image, paragraph("После")]),
    );
    expect(value.content[1].type).toBe("newsImage");
    expect(newsDocumentText(value)).toBe("До\n\nПосле");
    expect(newsDocumentAssetIds(value)).toEqual([assetId]);
  });
  it("accepts supported formatting and canonicalizes link attributes", () => {
    const value = canonicalNewsDocument({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Link",
              marks: [
                { type: "bold" },
                {
                  type: "link",
                  attrs: {
                    href: "https://example.com",
                    target: "_blank",
                    rel: "noopener noreferrer nofollow",
                    class: null,
                  },
                },
              ],
            },
          ],
        },
      ],
    });
    expect(value.content[0].content?.[0].marks?.[1]).toEqual({
      type: "link",
      attrs: { href: "https://example.com" },
    });
    expect(parseNewsDocument(value)).toEqual(value);
  });
  it("rejects unsafe links, injected node attributes and invalid nesting", () => {
    for (const href of [
      "javascript:alert(1)",
      "data:text/html,hello",
      "//evil.test",
      "https://",
      "https://user:pass@example.com",
      "https://example.com\n/",
    ]) {
      expect(() =>
        parseNewsDocument(
          doc([
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: "click",
                  marks: [{ type: "link", attrs: { href } }],
                },
              ],
            },
          ]),
        ),
      ).toThrow();
    }
    for (const node of [
      { ...image, attrs: { ...image.attrs, src: "https://evil.test" } },
      { type: "paragraph", content: [image] },
      { type: "text", text: "top level" },
      { type: "heading", attrs: { level: 1 }, content: [] },
      { type: "script", content: [] },
    ])
      expect(() => parseNewsDocument(doc([node]))).toThrow();
  });
  it("bounds images, text, captions, nesting, nodes and payload", () => {
    expect(() => parseNewsDocument(doc(Array(21).fill(image)))).toThrow();
    expect(() =>
      parseNewsDocument(doc([paragraph("x".repeat(20001))])),
    ).toThrow();
    expect(() =>
      parseNewsDocument(
        doc([{ ...image, attrs: { ...image.attrs, alt: "x".repeat(501) } }]),
      ),
    ).toThrow();
    let nested: unknown = paragraph("text");
    for (let n = 0; n < 10; n++)
      nested = { type: "blockquote", content: [nested] };
    expect(() => parseNewsDocument(doc([nested]))).toThrow();
    expect(() =>
      parseNewsDocument(doc(Array(501).fill(paragraph("")))),
    ).toThrow();
    expect(() => parseNewsDocument("x".repeat(250001))).toThrow();
  });
  it("counts Unicode characters consistently with Postgres", () => {
    expect(
      newsDocumentText(parseNewsDocument(doc([paragraph("😀".repeat(20000))]))),
    ).toHaveLength(40000);
    expect(() =>
      parseNewsDocument(doc([paragraph("😀".repeat(20001))])),
    ).toThrow();
  });
});
