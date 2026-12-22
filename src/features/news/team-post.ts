import { z } from "zod";
import {
  newsDocumentText,
  parseNewsDocument,
  type NewsDocument,
  type NewsNode,
} from "./document";
import { newsIdSchema } from "./schema";

/** Two pictures as base64 and the text; the pictures are at most 3 MB each. */
export const TEAM_POST_BYTES = 9 * 1024 * 1024;

const version = z.strictObject({
  title: z.string().trim().min(1).max(180),
  // Paragraphs, lists and headings of the article. The picture goes above them.
  content: z.array(z.unknown()).min(1),
  image: z.strictObject({
    alt: z.string().trim().min(1).max(500),
    jpeg: z.base64().max(4 * 1024 * 1024),
  }),
});
export const teamPostSchema = z
  .strictObject({ id: newsIdSchema, ru: version, he: version })
  .superRefine((post, ctx) => {
    for (const locale of ["ru", "he"] as const) {
      try {
        const text = parseNewsDocument({
          version: 1,
          type: "doc",
          content: post[locale].content,
        });
        if (
          newsDocumentText(text) &&
          !text.content.some((node) => node.type === "newsImage")
        )
          continue;
      } catch {
        // Reported below.
      }
      ctx.addIssue({ code: "custom", message: `invalidDocument:${locale}` });
    }
  });
export type TeamPost = z.infer<typeof teamPostSchema>;
export type StoredImage = { id: string; width: number; height: number };

export function teamPostDocument(
  post: TeamPost["ru"],
  image: StoredImage,
): NewsDocument {
  return parseNewsDocument({
    version: 1,
    type: "doc",
    content: [
      {
        type: "newsImage",
        attrs: {
          assetId: image.id,
          width: image.width,
          height: image.height,
          caption: "",
          alt: post.image.alt,
        },
      },
      ...(post.content as NewsNode[]),
    ],
  });
}
