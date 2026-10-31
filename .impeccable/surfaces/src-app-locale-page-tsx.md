---
version: 1
slug: "src-app-locale-page-tsx"
primary_target: "src/app/[locale]/page.tsx"
related_targets:
  [
    "src/app/interface.css",
    "src/features/catalog/view.tsx",
    "src/features/profiles/home.tsx",
    "src/features/profiles/editor.tsx",
  ]
---

# Mesto interface refinement

Scope: existing home/catalogue, authentication, account/profile editor, public profile and messaging presentation. Existing concept, all six palettes, font families, brand illustration, routes, features and content remain. Code-led refinement, not a new visual world or concept tournament. User explicitly said: «оставь концепцию как есть».

## Direction contract

THESIS: Give the existing Mesto concept a deliberate hierarchy: introduction then catalogue, identity then details, task then settings. Remove equal-weight nested frames and decorative chrome rather than adding another stylistic layer.
OWN-WORLD: Retain existing semantic palette colors and fonts exactly; preserve the geometric mark, architectural illustration and personal profile palette. Use opaque surfaces, a quieter resting-card treatment, consistent fields and genuine separators. No invented photographs or proof.
STORY: A visitor still meets Mesto, searches specialists, opens a profile and contacts them. An owner still edits, previews and publishes; authentication and messages keep their existing flows.
FIRST VIEWPORT: Keep the current section order. Refine hero scale/spacing, remove floating annotation cards and redundant eyebrow; keep existing copy and calls to action. Make catalogue filtering and compact specialists read as a coherent working area. Mobile hierarchy and 44px targets remain clear.
FORM: Existing-surface refinement; retain established composition and identity, no seed required. Apply consistent spacing, surfaces, labels and state treatments across public/private screens. Motion is restrained feedback, never decorative entrances or moving reading content.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

Quality bar: visibly more intentional at 390 and 1440px without a concept change; verify dark Hebrew and all palettes. No database/schema, auth, mail, search logic, navigation behavior or production changes. New rasters are not required. Temporary local-only data is used only for visual verification and must be cleaned up.
