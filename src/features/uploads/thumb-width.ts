// Thumbnail widths the public pages ask for. A fixed list keeps the cache
// bounded and stops arbitrary resize requests.
export const THUMB_WIDTHS = [192, 480, 960] as const;
export type ThumbWidth = (typeof THUMB_WIDTHS)[number];

export function parseThumbWidth(url: string): ThumbWidth | null {
  const value = Number(new URL(url).searchParams.get("w"));
  return (THUMB_WIDTHS as readonly number[]).includes(value)
    ? (value as ThumbWidth)
    : null;
}

export function withThumbWidth(path: string, width: ThumbWidth) {
  return `${path}${path.includes("?") ? "&" : "?"}w=${width}`;
}
