import { Fragment, type ReactNode } from "react";
import { parseNewsDocument, safeNewsHref, type NewsNode } from "./document";
export function newsImageUrl(id: string) {
  return `/api/news/images/${encodeURIComponent(id)}`;
}
function renderNode(node: NewsNode, key: number): ReactNode {
  const children = node.content?.map(renderNode);
  switch (node.type) {
    case "text": {
      let text: ReactNode = node.text;
      for (const mark of node.marks ?? []) {
        if (mark.type === "bold") text = <strong>{text}</strong>;
        if (mark.type === "italic") text = <em>{text}</em>;
        if (mark.type === "link" && safeNewsHref(mark.attrs?.href))
          text = (
            <a href={mark.attrs.href} rel="noopener noreferrer">
              {text}
            </a>
          );
      }
      return <Fragment key={key}>{text}</Fragment>;
    }
    case "hardBreak":
      return <br key={key} />;
    case "paragraph":
      return <p key={key}>{children?.length ? children : <br />}</p>;
    case "heading":
      return node.attrs?.level === 3 ? (
        <h3 key={key}>{children}</h3>
      ) : (
        <h2 key={key}>{children}</h2>
      );
    case "blockquote":
      return <blockquote key={key}>{children}</blockquote>;
    case "bulletList":
      return <ul key={key}>{children}</ul>;
    case "orderedList":
      return (
        <ol key={key} start={node.attrs?.start ?? 1}>
          {children}
        </ol>
      );
    case "listItem":
      return <li key={key}>{children}</li>;
    case "newsImage":
      return (
        <figure key={key}>
          {/* The authenticated media route enforces access on every request; image optimization would cache private bytes. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={newsImageUrl(node.attrs!.assetId!)}
            alt={node.attrs!.alt ?? ""}
            width={node.attrs!.width}
            height={node.attrs!.height}
            loading="lazy"
          />
          {node.attrs?.caption && <figcaption>{node.attrs.caption}</figcaption>}
        </figure>
      );
  }
}
export function NewsArticle({
  document,
  body = "",
}: {
  document?: unknown;
  body?: string;
}) {
  let parsed;
  if (document) {
    try {
      parsed = parseNewsDocument(document);
    } catch {
      /* A legacy text fallback also keeps malformed stored data inert. */
    }
  }
  if (parsed)
    return <div className="news-prose">{parsed.content.map(renderNode)}</div>;
  return <div className="news-prose whitespace-pre-wrap">{body}</div>;
}
