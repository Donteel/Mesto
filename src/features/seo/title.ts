// Search engines show about 60-65 characters of a page title and cut the rest.
export const TITLE_LIMIT = 65;

const size = (text: string) => [...text].length;

/** The first wording that fits a search result; the last one cut if none does. */
export function searchTitle(...wordings: string[]) {
  const fitting = wordings.find((wording) => size(wording) <= TITLE_LIMIT);
  if (fitting) return fitting;
  const last = wordings[wordings.length - 1] ?? "";
  const cut = [...last].slice(0, TITLE_LIMIT - 1).join("");
  const space = cut.lastIndexOf(" ");
  return `${(space > TITLE_LIMIT * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:|•—–-]+$/u, "")}…`;
}
