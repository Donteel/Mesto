import { palettes } from "@/features/appearance/palettes";
import { installBootstrapSource } from "@/components/install/policy";
// Static application code only; executes before the first paint. Storage may be
// unavailable in private browsers, so system preference remains a safe fallback.
export function ThemeScript() {
  return (
    <script
      dangerouslySetInnerHTML={{
        __html: `document.documentElement.dataset.palette='tea';try{var p=localStorage.getItem('mesto-palette');if(${JSON.stringify(palettes.map((p) => p.id))}.includes(p))document.documentElement.dataset.palette=p}catch(e){}try{var t=localStorage.getItem('mesto-theme');document.documentElement.dataset.theme=t==='light'||t==='dark'?t:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}catch(e){document.documentElement.dataset.theme=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'};${installBootstrapSource()}`,
      }}
    />
  );
}
