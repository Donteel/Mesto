---
name: Mesto — inherited system and shared header
description: Existing palette roles with the verified responsive header patterns; not a whole-site redesign.
colors:
  primary: "#365b38"
  primary-foreground: "#ffffff"
  background: "#f3f7ef"
  surface: "#ffffff"
  muted: "#e5eedb"
  foreground: "#263c2d"
  border: "#dce5d3"
  ring: "#365b38"
  primary-dark: "#b4ce9d"
  primary-foreground-dark: "#1a2b18"
  background-dark: "#142119"
  surface-dark: "#203026"
  muted-dark: "#2e4131"
  foreground-dark: "#e9f1e3"
  border-dark: "#40533d"
typography:
  header-label:
    fontFamily: '"Segoe UI", Arial, Helvetica, sans-serif'
    fontSize: "13px"
    fontWeight: 500
  header-label-desktop:
    fontFamily: '"Segoe UI", Arial, Helvetica, sans-serif'
    fontSize: "14px"
    fontWeight: 500
  menu-title:
    fontFamily: '"Segoe UI", Arial, Helvetica, sans-serif'
    fontSize: "20px"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "-0.025em"
  menu-navigation:
    fontFamily: '"Segoe UI", Arial, Helvetica, sans-serif'
    fontSize: "16px"
    fontWeight: 500
rounded:
  control: "12px"
  panel: "20px"
spacing:
  compact: "8px"
  control: "12px"
  header-block: "14px"
  panel: "20px"
  desktop-gap: "24px"
components:
  header-account:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.header-label}"
    rounded: "{rounded.control}"
    padding: "10px 12px"
    height: "44px"
  header-menu-trigger:
    textColor: "{colors.foreground}"
    rounded: "{rounded.control}"
    size: "44px"
  header-city:
    textColor: "{colors.foreground}"
    typography: "{typography.header-label}"
    padding: "8px 4px"
    height: "44px"
  header-settings-panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.panel}"
    padding: "{spacing.panel}"
    width: "min(344px, calc(100vw - 32px))"
  header-language-selected:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "9px"
    height: "44px"
---

# Design System: Mesto

## Overview

**Creative North Star: "Existing Mesto identity"**

This is a factual record of the existing Mesto palette roles and the finished
shared header. It does not establish a new visual identity or certify unrelated
screens. The inherited geometric brand mark, language support and six selectable
palettes remain intact. No new metaphor, display face or raster asset was chosen.

**Key Characteristics:**

- Semantic colors shared by light/dark modes and named palettes.
- One compact navigation row with city and a labelled account action.
- Secondary preferences grouped in an opaque, non-modal anchored panel.
- Russian and Hebrew layouts, including logical spacing and RTL.

## Colors

The frontmatter records the default `tea` palette, not the fallback `:root`
values. Actual colors are supplied by `src/app/globals.css`: `sky`, `tea`,
`lavender`, `autumn`, `graphite` and `cream` each override the same semantic roles
in light and dark modes. Preserve these bindings through `var(--primary)`,
`var(--surface)`, `var(--foreground)`, `var(--muted)`, `var(--border)` and
`var(--ring)`; do not hardcode the tea values into components.

### Primary

Primary and primary-foreground form the filled account action and the selected
language state. The menu's settings reuse the active palette instead of adding
new accent colors. The four small colors inside the existing brand mark are
identity artwork, not additional interface status colors.

### Neutral

Background is the page ground; surface is the opaque floating panel; muted groups
language choices and preference controls. Foreground supplies text and outline
icons. Border separates the header from content. Ring identifies keyboard focus.

## Typography

The header inherits the existing body stack. Mobile city/account labels use
header-label; at the established breakpoint they use header-label-desktop. Menu
navigation is one step larger, with menu-title providing the panel heading.
The existing wordmark is 32px, weight 700 and tracking -0.04em; it remains a brand
asset, not a prescription for page display typography.

## Layout

The shared header is a three-column grid: brand, flexible city, actions. Mobile
uses compact gaps and header-block padding; the measured row is 73px without an
extra safe-area inset. Brand and action targets are at least 44px. The city can
truncate its visual label while keeping the full accessible name.

At 640px the full wordmark and city location icon appear, gaps increase to 24px,
and block padding becomes 20px; the measured row is 89px. The inherited page
container remains max-w-7xl with 16px mobile and 32px larger-screen gutters.

The menu is anchored below its trigger with 12px offset and 16px collision
padding. Its width is bounded by the viewport, its available height is scrollable,
and its content uses logical alignment for Hebrew. Palette choices use three
columns; language choices stay together on one row.

## Elevation & Depth

The header rests on the page with a single bottom separator and no shadow. Only
the actual floating settings panel in this scope uses elevation:
`0 16px 48px color-mix(in srgb, var(--foreground) 16%, transparent)`.
This is not a rule legitimizing the older shadows elsewhere in the product.

## Shapes

Controls use the control radius; the popup uses the panel radius. Existing brand
geometry retains its own small corner treatments. Icons are inline outline SVGs,
with a consistent 1.75px stroke in the new header; there are no glyph substitutes.

## Components

### Account action and city

The account action is the filled, text-labelled control. It uses the compact
label on mobile and full label on larger screens; the accessible name stays full.
Inside account/messages routes its existing role changes to the catalogue return
action. City remains visible outside the settings panel and opens its existing
confirmation/manual-selection dialog.

### Settings panel

Base UI Popover handles anchoring, outside dismissal, Escape and focus restoration.
The panel contains catalogue navigation, authenticated-only messages, language,
theme and the six palettes. Changing a palette does not dismiss the menu. Theme
and palette synchronization remain mounted independently of the panel, so closing
it or changing locale does not reset the saved appearance.

The panel's opacity/scale transition is 180ms with
`cubic-bezier(0.23, 1, 0.32, 1)`, from scale(0.97), around its trigger origin.
Keyboard activation and reduced-motion preference disable that transition.
Hover treatments are gated to a fine pointer; keyboard focus uses a 2px ring
with a 3px offset.

## Do's and Don'ts

### Do:

- **Do** preserve the active semantic palette bindings and both language directions.
- **Do** keep the mobile city and labelled account action immediately available.
- **Do** retain 44px interaction targets and visible keyboard focus.
- **Do** keep secondary settings in the single anchored panel without nested menus.

### Don't:

- **Don't** turn the shared header back into several wrapping rows of equal pills.
- **Don't** replace full accessible names with the shortened visual labels.
- **Don't** tie appearance restoration to whether the menu is open.
- **Don't** treat legacy hero decoration, platform display typography or unrelated
  component shadows as approved rules for new surfaces; those are outside this record.
