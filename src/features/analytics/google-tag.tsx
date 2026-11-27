import Script from "next/script";

// Public GA4 measurement ID (G-…), linked to Google Ads for conversion import.
// Empty means the Google tag is not rendered at all.
export const GOOGLE_TAG_ID = "G-30Q75LCQWS";

// Loads gtag.js only for visitors without Do Not Track / Global Privacy
// Control, matching the first-party tracker in ./client.ts.
export function GoogleTag() {
  if (!/^G-[A-Z0-9]+$/.test(GOOGLE_TAG_ID)) return null;
  return (
    <Script id="google-tag" strategy="afterInteractive">
      {`(function(){var n=navigator;if(n.doNotTrack==="1"||n.globalPrivacyControl)return;window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};gtag("js",new Date());gtag("config","${GOOGLE_TAG_ID}");var s=document.createElement("script");s.async=true;s.src="https://www.googletagmanager.com/gtag/js?id=${GOOGLE_TAG_ID}";document.head.appendChild(s);})();`}
    </Script>
  );
}
