import { Fragment } from "react";
import Link from "next/link";
import type { Locale } from "@/i18n/config";

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;

/** Text with [label](address) links; "/path" stays in the page's language. */
function Inline({ locale, text }: { locale: Locale; text: string }) {
  const parts: React.ReactNode[] = [];
  let end = 0;
  for (const match of text.matchAll(LINK)) {
    const [whole, label, address] = match;
    parts.push(text.slice(end, match.index));
    end = match.index + whole.length;
    const className = "text-primary underline underline-offset-4";
    parts.push(
      address.startsWith("/") ? (
        <Link
          href={`/${locale}${address === "/" ? "" : address}`}
          className={className}
        >
          {label}
        </Link>
      ) : (
        <a
          href={address}
          target="_blank"
          rel="noopener noreferrer"
          className={className}
        >
          {label}
        </a>
      ),
    );
  }
  parts.push(text.slice(end));
  return parts.map((part, index) => <Fragment key={index}>{part}</Fragment>);
}

/**
 * Article text. A blank line separates blocks: "## " starts a heading,
 * lines starting with "- " make a list, anything else is a paragraph.
 */
export function ArticleBody({
  locale,
  text,
}: {
  locale: Locale;
  text: string;
}) {
  const blocks = text
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean);
  return (
    <div className="space-y-5 text-lg leading-relaxed text-foreground/85">
      {blocks.map((block, index) => {
        if (block.startsWith("## "))
          return (
            <h2
              key={index}
              className="pt-4 text-2xl font-semibold leading-snug text-foreground"
            >
              {block.slice(3)}
            </h2>
          );
        const lines = block.split("\n");
        if (lines.every((line) => line.startsWith("- ")))
          return (
            <ul key={index} className="list-disc space-y-2 ps-5">
              {lines.map((line, i) => (
                <li key={i}>
                  <Inline locale={locale} text={line.slice(2)} />
                </li>
              ))}
            </ul>
          );
        return (
          <p key={index} className="wrap-anywhere">
            <Inline locale={locale} text={block} />
          </p>
        );
      })}
    </div>
  );
}
