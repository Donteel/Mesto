/** Links of the site carry a language that the app does not need. */
export function redirectSystemPath({ path }: { path: string }) {
  try {
    const url = new URL(path, "https://mesto.co.il");
    const match = /^(?:\/(?:ru|he))?\/p\/([a-z0-9_-]+)/.exec(url.pathname);
    return match ? `/p/${match[1]}` : path;
  } catch {
    return "/";
  }
}
