// The visitor's answer to the cookie notice. "all" allows Google Analytics;
// "necessary" keeps only what the site itself needs (sign-in, language, city…).
// Kept in localStorage: Safari drops script-set cookies after a week.
export const COOKIE_CHOICE_KEY = "mesto-cookie-choice";

export type CookieChoice = "all" | "necessary";
export type CookieAnswer = { choice: CookieChoice; at: number };
/** null: not answered yet, so the notice is due. */
export type CookieState = CookieAnswer | null;

export function parseAnswer(value: string | null): CookieState {
  const match = /^(all|necessary):(\d{1,15})$/.exec(value ?? "");
  return match
    ? { choice: match[1] as CookieChoice, at: Number(match[2]) }
    : null;
}

/**
 * Runs before the first paint. Marks a page opened before the notice was
 * answered, so the "add to home screen" card waits for the next page.
 */
export function cookieBootstrapSource() {
  return `try{if(!localStorage.getItem(${JSON.stringify(COOKIE_CHOICE_KEY)})&&navigator.doNotTrack!=='1'&&!navigator.globalPrivacyControl)document.documentElement.dataset.cookieNotice=''}catch(e){}`;
}
