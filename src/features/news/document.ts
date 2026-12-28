export const NEWS_DOCUMENT_BYTES = 250_000;
export const NEWS_IMAGE_LIMIT = 20;
export type NewsMark = {
  type: "bold" | "italic" | "link";
  attrs?: { href: string };
};
export type NewsNode = {
  type:
    | "paragraph"
    | "heading"
    | "blockquote"
    | "bulletList"
    | "orderedList"
    | "listItem"
    | "text"
    | "hardBreak"
    | "newsImage";
  content?: NewsNode[];
  text?: string;
  marks?: NewsMark[];
  attrs?: {
    level?: number;
    start?: number;
    assetId?: string;
    width?: number;
    height?: number;
    caption?: string;
    alt?: string;
  };
};
export type NewsDocument = { version: 1; type: "doc"; content: NewsNode[] };
const uuid =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const blocks = [
  "paragraph",
  "heading",
  "blockquote",
  "bulletList",
  "orderedList",
  "newsImage",
];
export function safeNewsHref(value: unknown): value is string {
  if (
    typeof value !== "string" ||
    value.length > 2048 ||
    /[\s\u0000-\u001f\u007f]/u.test(value)
  )
    return false;
  if (!/^https?:\/\//i.test(value) && !/^mailto:[^@]+@[^@]+$/i.test(value))
    return false;
  try {
    const url = new URL(value);
    return (
      !url.username &&
      !url.password &&
      (url.protocol === "mailto:" || Boolean(url.hostname))
    );
  } catch {
    return false;
  }
}
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Invalid news document");
  return value as Record<string, unknown>;
}
function keys(value: Record<string, unknown>, allowed: string[]) {
  if (Object.keys(value).some((key) => !allowed.includes(key)))
    throw new Error("Invalid news attributes");
}
export function parseNewsDocument(input: unknown): NewsDocument {
  const encoded = typeof input === "string" ? input : JSON.stringify(input);
  if (
    !encoded ||
    new TextEncoder().encode(encoded).length > NEWS_DOCUMENT_BYTES
  )
    throw new Error("News document too large");
  const value = record(typeof input === "string" ? JSON.parse(input) : input);
  keys(value, ["version", "type", "content"]);
  if (
    value.version !== 1 ||
    value.type !== "doc" ||
    !Array.isArray(value.content) ||
    !value.content.length
  )
    throw new Error("Invalid news document");
  let nodes = 0,
    images = 0;
  function visit(inputNode: unknown, allowed: string[], depth: number): void {
    const node = record(inputNode);
    if (
      ++nodes > 500 ||
      depth > 8 ||
      typeof node.type !== "string" ||
      !allowed.includes(node.type)
    )
      throw new Error("Invalid news structure");
    keys(node, ["type", "content", "text", "marks", "attrs"]);
    if (node.type === "text") {
      if (
        typeof node.text !== "string" ||
        !node.text.length ||
        node.content ||
        node.attrs
      )
        throw new Error("Invalid news text");
      if (node.marks !== undefined) {
        if (!Array.isArray(node.marks) || node.marks.length > 3)
          throw new Error("Invalid news marks");
        const seen = new Set();
        for (const inputMark of node.marks) {
          const mark = record(inputMark);
          keys(mark, ["type", "attrs"]);
          if (
            !["bold", "italic", "link"].includes(String(mark.type)) ||
            seen.has(mark.type)
          )
            throw new Error("Invalid news mark");
          seen.add(mark.type);
          if (mark.type === "link") {
            const attrs = record(mark.attrs);
            keys(attrs, ["href"]);
            if (!safeNewsHref(attrs.href)) throw new Error("Invalid news link");
          } else if (mark.attrs !== undefined)
            throw new Error("Invalid news mark attributes");
        }
      }
      return;
    }
    if (node.text !== undefined || node.marks !== undefined)
      throw new Error("Invalid news node");
    if (node.type === "newsImage") {
      const attrs = record(node.attrs);
      keys(attrs, ["assetId", "width", "height", "caption", "alt"]);
      if (
        ++images > NEWS_IMAGE_LIMIT ||
        node.content !== undefined ||
        typeof attrs.assetId !== "string" ||
        !uuid.test(attrs.assetId)
      )
        throw new Error("Invalid news image");
      for (const key of ["width", "height"])
        if (
          !Number.isInteger(attrs[key]) ||
          Number(attrs[key]) < 1 ||
          Number(attrs[key]) > 1600
        )
          throw new Error("Invalid news dimensions");
      for (const key of ["caption", "alt"])
        if (
          typeof attrs[key] !== "string" ||
          Array.from(attrs[key] as string).length > 500
        )
          throw new Error("Invalid news caption");
      return;
    }
    if (node.type === "hardBreak") {
      if (node.content !== undefined || node.attrs !== undefined)
        throw new Error("Invalid news break");
      return;
    }
    if (node.type === "heading") {
      const attrs = record(node.attrs);
      keys(attrs, ["level"]);
      if (attrs.level !== 2 && attrs.level !== 3)
        throw new Error("Invalid news heading");
    } else if (node.type === "orderedList" && node.attrs !== undefined) {
      const attrs = record(node.attrs);
      keys(attrs, ["start"]);
      if (
        !Number.isInteger(attrs.start) ||
        Number(attrs.start) < 1 ||
        Number(attrs.start) > 1000
      )
        throw new Error("Invalid news list");
    } else if (node.attrs !== undefined)
      throw new Error("Invalid news attributes");
    const children = node.content ?? [];
    if (!Array.isArray(children)) throw new Error("Invalid news children");
    if (!["paragraph", "heading"].includes(node.type) && !children.length)
      throw new Error("Empty news container");
    const accepted = ["paragraph", "heading"].includes(node.type)
      ? ["text", "hardBreak"]
      : ["bulletList", "orderedList"].includes(node.type)
        ? ["listItem"]
        : blocks.filter((type) => type !== "newsImage");
    if (node.type === "listItem" && record(children[0]).type !== "paragraph")
      throw new Error("Invalid news list item");
    for (const child of children) visit(child, accepted, depth + 1);
  }
  for (const node of value.content) visit(node, blocks, 1);
  const document = value as unknown as NewsDocument;
  if (Array.from(newsDocumentText(document)).length > 20000)
    throw new Error("News text too long");
  return document;
}
export function newsDocumentText(document: NewsDocument): string {
  function text(node: NewsNode): string {
    if (node.type === "text") return node.text ?? "";
    if (node.type === "hardBreak") return "\n";
    if (node.type === "newsImage") return "";
    return (node.content ?? [])
      .map(text)
      .filter((value) => value !== "")
      .join(["paragraph", "heading"].includes(node.type) ? "" : "\n\n");
  }
  return document.content
    .filter((node) => node.type !== "newsImage")
    .map(text)
    .join("\n\n")
    .trim();
}
export function newsDocumentAssetIds(document: NewsDocument): string[] {
  return [
    ...new Set(
      document.content
        .filter((node) => node.type === "newsImage")
        .map((node) => node.attrs!.assetId!),
    ),
  ];
}
export function legacyNewsDocument(body: string): NewsDocument {
  // Existing plain text had no paragraph-count limit. A single pre-wrapped text
  // node preserves unusually fragmented legacy articles without losing bytes.
  const estimatedNodes =
    body.split(/\n/).length * 2 + body.split("\n\n").length;
  if (estimatedNodes > 450)
    return {
      version: 1,
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: body ? [{ type: "text", text: body }] : [],
        },
      ],
    };
  return {
    version: 1,
    type: "doc",
    content: body.split("\n\n").map((paragraph) => ({
      type: "paragraph",
      content: paragraph
        .split("\n")
        .flatMap((text, index): NewsNode[] => [
          ...(index ? [{ type: "hardBreak" } as NewsNode] : []),
          ...(text ? [{ type: "text", text } as NewsNode] : []),
        ]),
    })),
  };
}
/** Strip library-owned link defaults; the stored schema only needs a safe href. */
export function canonicalNewsDocument(json: unknown): NewsDocument {
  function clean(input: unknown): unknown {
    if (Array.isArray(input)) return input.map(clean);
    if (!input || typeof input !== "object") return input;
    const row = input as Record<string, unknown>;
    if (row.type === "link")
      return { type: "link", attrs: { href: record(row.attrs).href } };
    if (row.type === "orderedList")
      return {
        type: "orderedList",
        attrs: { start: record(row.attrs).start ?? 1 },
        content: clean(row.content),
      };
    return Object.fromEntries(
      Object.entries(row).map(([key, value]) => [key, clean(value)]),
    );
  }
  return parseNewsDocument({ ...record(clean(json)), version: 1 });
}

const imageIds = (nodes: NewsNode[] = []): string[] =>
  nodes.flatMap((node) =>
    node.type === "newsImage" && node.attrs?.assetId
      ? [node.attrs.assetId]
      : imageIds(node.content),
  );

/** Ids of the pictures in a stored post, in order; none if it is not valid. */
export function newsImageIds(document: unknown) {
  if (!document) return [];
  try {
    return imageIds(parseNewsDocument(document).content);
  } catch {
    return [];
  }
}
