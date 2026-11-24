# Mobile installation banner

Approved by the user on 2026-11-17: compact banner under the header, with “Место — всегда под рукой”, explanatory copy, Add and Close controls. The goal is one-tap return to Mesto from a smartphone home screen.

## Approaches

Use an in-flow banner under the header (approved), rather than a fixed bottom banner that covers page content. Android uses the native install prompt when available; otherwise show manual browser-menu steps. iPhone shows Share → Add to Home Screen instructions; embedded browsers are directed to Safari. Keep the existing visual language, light/dark themes, Russian and Hebrew/RTL.

## Behavior and constraints

- Show only on mobile Android/iOS browsers, below 768px. Hide in standalone/fullscreen mode and immediately after installation.
- Closing stores a 30-day expiry on this browser. Storage failures must not break the page or closing for the current session.
- Instructions expand inline, with a labelled disclosure button; no overlay or focus trap.
- Add a stable app manifest, standalone display, existing Mesto brand mark, PNG icons at 192/512px and an Apple touch icon. Root start URL follows the existing Russian redirect.
- No new dependencies, offline caching, push notifications, or deployment in this change. Native installation must be checked on a real phone; browser tests simulate its events.

Implementation calls delegated by the user: native work in the current clean feature checkout, existing colors/components, manual Android fallback, no fixed placement.
