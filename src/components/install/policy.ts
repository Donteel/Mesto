export const installDismissalKey = "mesto-install-dismissed-until";

export function isInstallDismissed(value: string | null, now: number): boolean {
  const expiry = Number(value);
  return Number.isFinite(expiry) && expiry > now;
}

// Runs in the head before the body is painted. Keep the exact same visibility
// policy as the interactive store, without waiting for React hydration.
export function installBootstrapSource() {
  return `(function(){try{var dismissed=null;try{dismissed=localStorage.getItem(${JSON.stringify(installDismissalKey)})}catch(e){}var standalone=navigator.standalone||matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;document.documentElement.dataset.installPlatform=standalone||(${isInstallDismissed.toString()})(dismissed,Date.now())?'':((${installPlatform.toString()})(navigator.userAgent,navigator.maxTouchPoints||0,matchMedia('(max-width: 767px)').matches)||'')}catch(e){}})();`;
}

export function installPlatform(
  userAgent: string,
  maxTouchPoints: number,
  narrow: boolean,
): "ios" | "android" | null {
  if (!narrow) return null;
  if (
    /iPhone|iPad|iPod/i.test(userAgent) ||
    (/Macintosh/i.test(userAgent) && maxTouchPoints > 1)
  )
    return "ios";
  if (/Android/i.test(userAgent)) return "android";
  return null;
}
