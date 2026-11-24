"use client";
import { useEffect, useRef, useState } from "react";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import type { Locale } from "@/i18n/config";
import {
  canonicalNewsDocument,
  safeNewsHref,
  type NewsDocument,
} from "./document";
import { newsImageInsertion } from "./editor-transactions";
import { NewsImageNode } from "./image-node";
import { newsEditorMessages } from "./editor-messages";
import { newsImageUrl } from "./article";
export type NewsImageAsset = { id: string; width: number; height: number };
type Props = {
  locale: Locale;
  language: Locale;
  label: string;
  initialDocument: NewsDocument;
  disabled: boolean;
  assets: NewsImageAsset[];
  onChange: (document: NewsDocument) => void;
  onInvalid: (invalid: boolean) => void;
  onUpload: (file: File) => Promise<NewsImageAsset>;
  onBusy: (busy: boolean) => void;
  onReady: () => void;
};
export function RichNewsEditor({
  locale,
  language,
  label,
  initialDocument,
  disabled,
  assets,
  onChange,
  onInvalid,
  onUpload,
  onBusy,
  onReady,
}: Props) {
  const t = newsEditorMessages[locale];
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false),
    [error, setError] = useState(""),
    [library, setLibrary] = useState(false),
    [linkOpen, setLinkOpen] = useState(false),
    [href, setHref] = useState("");
  const editor = useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        horizontalRule: false,
        strike: false,
        underline: false,
        link: {
          openOnClick: false,
          autolink: false,
          linkOnPaste: false,
          isAllowedUri: (url) => safeNewsHref(url),
        },
      }),
      NewsImageNode.configure({ locale }),
    ],
    content: { type: "doc", content: initialDocument.content },
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-label": label,
        "aria-multiline": "true",
        dir: language === "he" ? "rtl" : "ltr",
        lang: language,
        "data-placeholder": t.empty,
        class: "news-prose news-writing-area",
      },
    },
    onCreate: () => onReady(),
    onUpdate: ({ editor }) => {
      try {
        const document = canonicalNewsDocument(editor.getJSON());
        onChange(document);
        onInvalid(false);
      } catch {
        onInvalid(true);
      }
    },
  });
  const state = useEditorState({
    editor,
    selector: ({ editor }) =>
      editor
        ? {
            bold: editor.isActive("bold"),
            italic: editor.isActive("italic"),
            heading: editor.isActive("heading"),
            bullets: editor.isActive("bulletList"),
            numbers: editor.isActive("orderedList"),
            quote: editor.isActive("blockquote"),
            link: editor.isActive("link"),
            images: editor.state.doc.content.content.filter(
              (node) => node.type.name === "newsImage",
            ).length,
            text: Array.from(editor.getText()).length,
          }
        : null,
  });
  useEffect(() => {
    editor?.setEditable(!disabled && !uploading);
  }, [editor, disabled, uploading]);
  function insert(asset: NewsImageAsset, position?: number) {
    if (!editor) return;
    if ((state?.images ?? 0) >= 20) {
      setError(t.limit);
      return;
    }
    // Images are top-level blocks. Insert after the current top-level block,
    // splitting a paragraph at the cursor when necessary.
    editor.view.dispatch(
      newsImageInsertion(
        editor.state,
        asset,
        position ?? editor.state.selection.from,
      ),
    );
    editor.commands.focus();
    setLibrary(false);
    setError("");
  }
  async function upload(file?: File) {
    if (!file || !editor) return;
    if ((state?.images ?? 0) >= 20) {
      setError(t.limit);
      return;
    }
    const position = editor.state.selection.from;
    setError("");
    setUploading(true);
    onBusy(true);
    editor.setEditable(false);
    try {
      const asset = await onUpload(file);
      insert(asset, position);
    } catch (error) {
      const code = error instanceof Error ? error.message : "unavailable";
      setError(t[code as keyof typeof t] ?? t.unavailable);
    } finally {
      setUploading(false);
      onBusy(false);
    }
  }
  const tools = [
    {
      label: t.bold,
      content: <strong>B</strong>,
      active: state?.bold,
      run: () => editor?.chain().focus().toggleBold().run(),
    },
    {
      label: t.italic,
      content: <em>I</em>,
      active: state?.italic,
      run: () => editor?.chain().focus().toggleItalic().run(),
    },
    {
      label: t.heading,
      content: "H2",
      active: state?.heading,
      run: () => editor?.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      label: t.bullets,
      content: "≡",
      active: state?.bullets,
      run: () => editor?.chain().focus().toggleBulletList().run(),
    },
    {
      label: t.numbers,
      content: "1.",
      active: state?.numbers,
      run: () => editor?.chain().focus().toggleOrderedList().run(),
    },
    {
      label: t.quote,
      content: "❝",
      active: state?.quote,
      run: () => editor?.chain().focus().toggleBlockquote().run(),
    },
    {
      label: t.link,
      content: (
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden="true"
        >
          <path
            d="m10 13 4-4m-6 6-2 2a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0m2 3 2-2a4 4 0 0 1 6 6l-5 5a4 4 0 0 1-6 0"
            transform="translate(1 0)"
          />
        </svg>
      ),
      active: state?.link,
      run: () => {
        setHref(String(editor?.getAttributes("link").href ?? ""));
        setLinkOpen(!linkOpen);
      },
    },
  ];
  return (
    <div className="news-rich-editor" aria-busy={uploading}>
      <div className="news-tools" role="group" aria-label={t.toolbar}>
        {tools.map((tool) => (
          <button
            key={tool.label}
            type="button"
            title={tool.label}
            aria-label={tool.label}
            aria-pressed={Boolean(tool.active)}
            disabled={disabled || uploading || !editor}
            onMouseDown={(event) => event.preventDefault()}
            onClick={tool.run}
          >
            {tool.content}
          </button>
        ))}
        <span className="news-tool-divider" aria-hidden="true" />
        <button
          type="button"
          className="news-add-image"
          disabled={disabled || uploading || !editor}
          onClick={() => fileInput.current?.click()}
        >
          <span aria-hidden="true">＋</span>
          {t.addImage}
        </button>
        <button
          type="button"
          aria-label={t.library}
          title={t.library}
          disabled={disabled || uploading || !editor}
          onClick={() => setLibrary(!library)}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
          >
            <rect x="3" y="3" width="18" height="18" rx="3" />
            <path d="m3 17 5-5 4 4 4-6 5 7" />
            <circle cx="8" cy="8" r="1" />
          </svg>
        </button>
      </div>
      <input
        ref={fileInput}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-label={t.upload}
        className="sr-only"
        tabIndex={-1}
        disabled={disabled || uploading}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          void upload(file);
        }}
      />
      {linkOpen && (
        <div className="news-link-editor">
          <label>
            {t.linkLabel}
            <input
              dir="ltr"
              type="url"
              value={href}
              placeholder={t.linkHint}
              maxLength={2048}
              onChange={(event) => setHref(event.target.value)}
            />
          </label>
          <button
            type="button"
            disabled={disabled || uploading}
            onClick={() => {
              if (!safeNewsHref(href)) {
                setError(t.linkError);
                return;
              }
              editor
                ?.chain()
                .focus()
                .extendMarkRange("link")
                .setLink({ href })
                .run();
              setLinkOpen(false);
              setError("");
            }}
          >
            {t.apply}
          </button>
          <button
            type="button"
            disabled={disabled || uploading}
            onClick={() => {
              editor?.chain().focus().extendMarkRange("link").unsetLink().run();
              setLinkOpen(false);
            }}
          >
            {t.unlink}
          </button>
          <button type="button" onClick={() => setLinkOpen(false)}>
            {t.close}
          </button>
        </div>
      )}
      {library && (
        <div className="news-image-library">
          <p className="text-sm font-medium">{t.library}</p>
          {!assets.length && (
            <p className="text-sm text-foreground/65">{t.noImages}</p>
          )}
          <div className="grid grid-cols-3 gap-3">
            {assets.map((asset, index) => (
              <button
                key={asset.id}
                type="button"
                disabled={disabled || uploading}
                aria-label={`${t.insert} ${index + 1}`}
                onClick={() => insert(asset)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={newsImageUrl(asset.id)}
                  alt={`${t.newImage} ${index + 1}`}
                  width={asset.width}
                  height={asset.height}
                />
              </button>
            ))}
          </div>
        </div>
      )}
      {uploading && (
        <p role="status" className="news-upload-status">
          {t.uploading}
        </p>
      )}
      {error && (
        <p role="alert" className="px-5 pt-4 text-sm text-danger">
          {error}
        </p>
      )}
      {!editor && (
        <p role="status" className="p-6 text-foreground/60">
          {t.loading}
        </p>
      )}
      <EditorContent editor={editor} />
      <div className="news-editor-footnote">
        <span>{t.imageHint}</span>
        <span>
          {state?.text ?? 0}/20 000 {t.words} · {state?.images ?? 0}/20{" "}
          {t.images}
        </span>
      </div>
    </div>
  );
}
