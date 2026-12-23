export type TextPart = { text: string; href?: string };

// Bare addresses ("instagram.com/name") count only with a familiar ending, so
// file names and abbreviations typed by specialists stay plain text.
const candidate =
  /https?:\/\/[^\s<>"«»]+|(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:com|net|org|info|biz|shop|store|site|online|app|dev|pro|art|studio|beauty|link|page|me|io|co|il|ru|ua|by|kz|eu|de|uk|fr|tv|ee|be|gle|ly|gg)(?![a-z0-9-])(?::\d+)?(?:[/?#][^\s<>"«»]*)?/gi;

/** Drops the punctuation of the sentence, but keeps balanced brackets. */
function trimEnd(value: string) {
  let text = value;
  for (;;) {
    const last = text.at(-1) ?? "";
    const unpaired =
      (last === ")" && text.split(")").length > text.split("(").length) ||
      (last === "]" && text.split("]").length > text.split("[").length);
    if (!unpaired && !/[.,!?:;'’”…*]/.test(last)) return text;
    text = text.slice(0, -1);
  }
}

function isUrl(value: string) {
  try {
    return Boolean(new URL(value).hostname);
  } catch {
    return false;
  }
}

/** Splits plain text into text and web links. Only http(s) links come out. */
export function splitTextLinks(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let end = 0;
  for (const match of text.matchAll(candidate)) {
    const link = trimEnd(match[0]);
    const after = text.slice(match.index + link.length);
    const bare = !/^https?:/i.test(link);
    // Part of an email address or of a longer word. A dash is fine after a
    // Hebrew or Russian prefix: "ב-instagram.com".
    const before = text.slice(Math.max(0, match.index - 2), match.index);
    const glued =
      /[\w@.+/-]$/.test(before) &&
      !/[\u0590-\u05ff\u0400-\u04ff]-$/.test(before);
    if (bare && (glued || /^[\w.+-]*@/.test(after))) continue;
    const href = bare ? `https://${link}` : link;
    if (!isUrl(href)) continue;
    if (match.index > end) parts.push({ text: text.slice(end, match.index) });
    parts.push({ text: link, href });
    end = match.index + link.length;
  }
  if (end < text.length) parts.push({ text: text.slice(end) });
  return parts;
}
