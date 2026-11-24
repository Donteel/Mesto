import { getSchema } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { EditorState } from "@tiptap/pm/state";
import { expect, it } from "vitest";
import {
  newsImageInsertion,
  newsImageMovement,
} from "../../src/features/news/editor-transactions";
import { Node } from "@tiptap/core";
const schema = getSchema([
  StarterKit,
  Node.create({
    name: "newsImage",
    group: "block",
    atom: true,
    addAttributes() {
      return {
        assetId: { default: "" },
        width: { default: 1 },
        height: { default: 1 },
        caption: { default: "" },
        alt: { default: "" },
      };
    },
  }),
]);
const p = (text = "") =>
  schema.nodes.paragraph.create(null, text ? schema.text(text) : null);
const image = {
  id: "a0000000-0000-4000-8000-000000000001",
  width: 1200,
  height: 800,
};
it("replaces an empty insertion paragraph and keeps a place to continue writing", () => {
  const state = EditorState.create({
    schema,
    doc: schema.nodes.doc.create(null, [p("Before"), p()]),
  });
  const tr = newsImageInsertion(state, image, 9);
  expect(tr.doc.toJSON().content.map((n: { type: string }) => n.type)).toEqual([
    "paragraph",
    "newsImage",
    "paragraph",
  ]);
  expect(tr.selection.$from.parent.type.name).toBe("paragraph");
});
it("splits text exactly at the insertion cursor", () => {
  const state = EditorState.create({
    schema,
    doc: schema.nodes.doc.create(null, [p("BeforeAfter")]),
  });
  const tr = newsImageInsertion(state, image, 7);
  expect(tr.doc.child(0).textContent).toBe("Before");
  expect(tr.doc.child(1).type.name).toBe("newsImage");
  expect(tr.doc.child(2).textContent).toBe("After");
});
it("moves an image across adjacent blocks and preserves its attributes", () => {
  const photo = schema.nodes.newsImage.create({
    assetId: image.id,
    width: 1200,
    height: 800,
    caption: "Caption",
    alt: "Alt",
  });
  const state = EditorState.create({
    schema,
    doc: schema.nodes.doc.create(null, [p("Before"), photo, p("After")]),
  });
  const moved = newsImageMovement(state, 8, -1)!;
  expect(moved.doc.child(0).eq(photo)).toBe(true);
  const again = newsImageMovement(state.apply(moved), 0, 1)!;
  expect(again.doc.eq(state.doc)).toBe(true);
  expect(newsImageMovement(state.apply(moved), 0, -1)).toBeNull();
});
