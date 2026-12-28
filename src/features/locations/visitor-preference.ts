let backgroundDefault: AbortController | undefined;
let manuallyChosen = false;

export function beginBackgroundCityDefault() {
  if (manuallyChosen) return undefined;
  backgroundDefault?.abort();
  backgroundDefault = new AbortController();
  return backgroundDefault;
}

export const manualCityPreferred = () => manuallyChosen;

export function preferManualCity() {
  manuallyChosen = true;
  backgroundDefault?.abort();
}
