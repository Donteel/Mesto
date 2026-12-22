// Which banners this browser closed: a cookie, so the server leaves them out
// and nothing flashes while the page loads.
export const CLOSED_COOKIE = "mesto_banners_closed";
const MAX_AGE = 60 * 60 * 24 * 365;
const LIMIT = 40;

export function parseClosed(value: string | undefined | null) {
  return (value ?? "").split(".").filter((code) => /^[a-f0-9]{8}$/.test(code));
}

export function addClosed(value: string, code: string) {
  const codes = parseClosed(value).filter((item) => item !== code);
  return [...codes, code].slice(-LIMIT).join(".");
}

const listeners = new Set<() => void>();
// Closing works for this visit even when cookies are blocked.
let session = "";

function readCookie() {
  const match = document.cookie.match(
    new RegExp(`(?:^|; )${CLOSED_COOKIE}=([^;]*)`),
  );
  return match?.[1] ?? "";
}

export function closedSnapshot() {
  const cookie = readCookie();
  return parseClosed(session).reduce(
    (value, code) =>
      parseClosed(value).includes(code) ? value : addClosed(value, code),
    cookie,
  );
}

export function subscribeClosed(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

export function closeBanner(code: string) {
  session = addClosed(session, code);
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${CLOSED_COOKIE}=${addClosed(readCookie(), code)}; Path=/; Max-Age=${MAX_AGE}; SameSite=Lax${secure}`;
  listeners.forEach((notify) => notify());
}
