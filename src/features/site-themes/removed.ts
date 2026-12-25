/**
 * A visitor can remove the festive look on their device. The site offers no
 * way back, but the choice covers one season: the same theme shows again when
 * it runs next year.
 */
export const REMOVED_KEY = "mesto-event-removed";
const SEASON_MS = 120 * 86_400_000;

export function removedFor(value: string | null, theme: string, now: number) {
  const [id, time] = (value ?? "").split(":");
  return id === theme && now - Number(time) < SEASON_MS;
}

/** The same check for the script in <head>. */
export const removedSource = (theme: string) =>
  `(function(){try{var v=(localStorage.getItem(${JSON.stringify(REMOVED_KEY)})||"").split(":");return v[0]===${JSON.stringify(theme)}&&Date.now()-Number(v[1])<${SEASON_MS}}catch(e){return false}})()`;
