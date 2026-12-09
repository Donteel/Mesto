/** Plain-text answer: blank line = paragraph, lines starting with "- " = list. */
export function AnswerText({ text }: { text: string }) {
  const blocks = text
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean);
  return (
    <div className="space-y-3 leading-relaxed">
      {blocks.map((block, index) => {
        const lines = block.split("\n");
        if (lines.every((line) => /^\s*[-•]\s+/.test(line)))
          return (
            <ul key={index} className="list-disc space-y-1 ps-5">
              {lines.map((line, i) => (
                <li key={i}>{line.replace(/^\s*[-•]\s+/, "")}</li>
              ))}
            </ul>
          );
        return (
          <p key={index} className="wrap-anywhere whitespace-pre-line">
            {block}
          </p>
        );
      })}
    </div>
  );
}

/** Text of an answer without list markers, for structured data and summaries. */
export function plainAnswer(text: string) {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/^\s*[-•]\s+/gm, "")
    .replace(/\n{2,}/g, "\n")
    .trim();
}
