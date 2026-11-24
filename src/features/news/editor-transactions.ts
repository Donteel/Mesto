import {
  TextSelection,
  type EditorState,
  type Transaction,
} from "@tiptap/pm/state";
export function newsImageInsertion(
  state: EditorState,
  asset: { id: string; width: number; height: number },
  position: number,
): Transaction {
  const tr = state.tr;
  const resolved = state.doc.resolve(
    Math.max(0, Math.min(position, state.doc.content.size)),
  );
  const image = state.schema.nodes.newsImage.create({
    assetId: asset.id,
    width: asset.width,
    height: asset.height,
    caption: "",
    alt: "",
  });
  let at = resolved.depth ? resolved.after(1) : resolved.pos;
  if (resolved.depth === 1 && resolved.parent.isTextblock) {
    if (!resolved.parent.content.size) {
      at = resolved.before(1);
      tr.delete(at, resolved.after(1));
    } else if (resolved.parentOffset === 0) at = resolved.before(1);
    else if (resolved.parentOffset < resolved.parent.content.size) {
      tr.split(resolved.pos);
      at = resolved.pos + 1;
    }
  }
  tr.insert(at, image);
  const after = at + image.nodeSize;
  if (!tr.doc.nodeAt(after)?.isTextblock)
    tr.insert(after, state.schema.nodes.paragraph.create());
  return tr
    .setSelection(TextSelection.create(tr.doc, after + 1))
    .scrollIntoView();
}
export function newsImageMovement(
  state: EditorState,
  position: number,
  direction: -1 | 1,
): Transaction | null {
  const siblings: { pos: number; size: number }[] = [];
  state.doc.forEach((node, pos) => siblings.push({ pos, size: node.nodeSize }));
  const index = siblings.findIndex((item) => item.pos === position),
    neighbor = siblings[index + direction],
    node = state.doc.nodeAt(position);
  if (index < 0 || !neighbor || node?.type.name !== "newsImage") return null;
  const target = direction < 0 ? neighbor.pos : position + neighbor.size;
  return state.tr
    .delete(position, position + node.nodeSize)
    .insert(target, node)
    .scrollIntoView();
}
