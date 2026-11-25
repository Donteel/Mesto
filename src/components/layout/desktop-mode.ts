// Phones answer "Request desktop site" by sending a desktop user agent, but the
// responsive layout follows the screen width, so nothing visibly changed. When a
// touch device with a phone-sized screen identifies itself as a desktop, lay the
// page out at desktop width instead. Tablets (iPadOS sends a Mac user agent by
// default) have a shortest side of at least 768px and keep the normal layout.
export const desktopModeWidth = 1280;

export function requestsDesktopLayout(
  userAgent: string,
  maxTouchPoints: number,
  shortestSide: number,
): boolean {
  if (/Mobi|Android|iPhone|iPad|iPod/i.test(userAgent)) return false;
  return maxTouchPoints > 0 && shortestSide > 0 && shortestSide < 768;
}

// Next.js can render more than one viewport tag and re-render them on client
// navigation; the browser uses the last one, so every tag is rewritten and the
// observer re-applies the width whenever they change.
export function desktopModeBootstrapSource() {
  return `(function(){try{if(!(${requestsDesktopLayout.toString()})(navigator.userAgent,navigator.maxTouchPoints||0,Math.min(screen.width,screen.height)))return;var c='width=${desktopModeWidth}';var apply=function(){var ms=document.querySelectorAll('meta[name="viewport"]');for(var i=0;i<ms.length;i++)if(ms[i].getAttribute('content')!==c)ms[i].setAttribute('content',c)};document.documentElement.dataset.desktopMode='';apply();if(typeof MutationObserver==='function')new MutationObserver(apply).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['content']})}catch(e){}})();`;
}
