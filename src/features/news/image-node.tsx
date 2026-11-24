"use client";
import { Node, mergeAttributes } from "@tiptap/core";
import {
  NodeViewWrapper,
  ReactNodeViewRenderer,
  useEditorState,
  type ReactNodeViewProps,
} from "@tiptap/react";
import { useState } from "react";
import type { Locale } from "@/i18n/config";
import { newsEditorMessages } from "./editor-messages";
import { newsImageUrl } from "./article";
import { newsImageMovement } from "./editor-transactions";

function NewsImageView({
  node,
  editor,
  getPos,
  updateAttributes,
  deleteNode,
  extension,
  selected,
}: ReactNodeViewProps) {
  const t =
    newsEditorMessages[(extension.options as { locale: Locale }).locale];
  const [failed, setFailed] = useState(false);
  const location = useEditorState({
    editor,
    selector: ({ editor }) => {
      const positions: number[] = [];
      editor.state.doc.forEach((_node, pos) => positions.push(pos));
      return {
        index: positions.indexOf(getPos() ?? -1),
        count: positions.length,
        editable: editor.isEditable,
      };
    },
  });
  function move(direction: -1 | 1) {
    const pos = getPos();
    if (typeof pos !== "number") return;
    const tr = newsImageMovement(editor.state, pos, direction);
    if (!tr) return;
    editor.view.dispatch(tr);
    editor.commands.focus();
  }
  return (
    <NodeViewWrapper
      data-news-image=""
      className={`news-image-editor ${selected ? "is-selected" : ""}`}
      contentEditable={false}
    >
      <figure>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={newsImageUrl(String(node.attrs.assetId))}
          width={node.attrs.width}
          height={node.attrs.height}
          alt={node.attrs.alt}
          onError={() => setFailed(true)}
        />
        {failed && (
          <p role="alert" className="text-sm text-danger">
            {t.imageFailed}
          </p>
        )}
        <div className="news-image-fields">
          <label>
            <span>{t.caption}</span>
            <input
              aria-label={t.caption}
              maxLength={500}
              value={node.attrs.caption}
              disabled={!editor.isEditable}
              placeholder={t.caption}
              onChange={(event) =>
                updateAttributes({ caption: event.target.value })
              }
            />
          </label>
          <label>
            <span>{t.alt}</span>
            <input
              aria-label={t.alt}
              maxLength={500}
              value={node.attrs.alt}
              disabled={!editor.isEditable}
              placeholder={t.altHint}
              onChange={(event) =>
                updateAttributes({ alt: event.target.value })
              }
            />
          </label>
        </div>
      </figure>
      <div className="news-image-controls">
        <button
          type="button"
          aria-label={t.up}
          title={t.up}
          disabled={!location.editable || location.index <= 0}
          onClick={() => move(-1)}
        >
          ↑
        </button>
        <button
          type="button"
          aria-label={t.down}
          title={t.down}
          disabled={!location.editable || location.index >= location.count - 1}
          onClick={() => move(1)}
        >
          ↓
        </button>
        <button
          type="button"
          aria-label={t.remove}
          onClick={() => deleteNode()}
          disabled={!editor.isEditable}
        >
          {t.remove}
        </button>
      </div>
    </NodeViewWrapper>
  );
}
export const NewsImageNode = Node.create({
  name: "newsImage",
  group: "block",
  atom: true,
  draggable: false,
  isolating: true,
  addOptions() {
    return { locale: "ru" as Locale };
  },
  addAttributes() {
    return {
      assetId: { default: "" },
      width: { default: 1 },
      height: { default: 1 },
      caption: { default: "" },
      alt: { default: "" },
    };
  },
  // Only server-issued asset IDs inserted by our controls can create this node.
  parseHTML() {
    return [];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      "figure",
      mergeAttributes({ "data-news-image": "" }, HTMLAttributes),
    ];
  },
  addNodeView() {
    return ReactNodeViewRenderer(NewsImageView);
  },
});
