import { palettes } from "@/features/appearance/palettes";
import { installBootstrapSource } from "@/components/install/policy";
import { cookieBootstrapSource } from "@/features/cookies/choice";
import { desktopModeBootstrapSource } from "@/components/layout/desktop-mode";
// Static application code only; executes before the first paint. Storage may be
// unavailable in private browsers, so the site's light theme is the fallback.
export function ThemeScript() {
  return (
    <script
      dangerouslySetInnerHTML={{
        __html: `document.documentElement.dataset.palette='sky';document.documentElement.dataset.theme='light';try{var p=localStorage.getItem('mesto-palette');if(${JSON.stringify(palettes.map((p) => p.id))}.includes(p))document.documentElement.dataset.palette=p}catch(e){}try{var t=localStorage.getItem('mesto-theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){};${desktopModeBootstrapSource()}${installBootstrapSource()}${cookieBootstrapSource()};try{if(navigator.standalone)document.documentElement.dataset.standalone='1'}catch(e){}`,
      }}
    />
  );
}
