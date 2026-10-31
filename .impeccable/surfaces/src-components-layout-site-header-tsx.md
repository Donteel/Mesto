---
version: 1
slug: "src-components-layout-site-header-tsx"
primary_target: "src/components/layout/site-header.tsx"
related_targets: []
---

# Header

Scope: existing shared header component, Operate, code-led. Preserve the established Mesto identity and all routes, authentication, city and appearance behavior. User confirmed account and city are the mobile priorities. No image comp or new visual world required for this component.

## Direction contract

THESIS: An app navigation bar whose two visible jobs are city and personal account. Replace the wrapping row of equal pills with one composed bar and a deliberate settings panel.
OWN-WORLD: Existing Mesto palette tokens and geometric brand mark. Flat controls, one filled account action, consistent 1.75px outline icons. Opaque floating settings surface.
STORY: See the city, enter the account, or open the menu for language, appearance and secondary navigation. Messages remain available to signed-in users.
FIRST VIEWPORT: A single approximately 72px mobile row: brand mark, flexible city text, labelled account action and 44px menu target. Desktop restores the full wordmark and more generous spacing. No horizontal overflow at 320px.
FORM: Narrow component replacement within established visual world; concept roll not applicable. City and account have fixed priority; settings become a non-modal anchored panel. CSS motion 180ms from its trigger, instant for keyboard and reduced motion.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

No shipping raster assets added. Existing colors and fonts are inherited; system documentation must describe only the changed header scope.
