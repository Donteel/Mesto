---
name: Mesto — inherited interface system
description: Existing Mesto identity with shared public and account presentation rules.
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
    fontFamily: '"Rubik Variable", "Segoe UI", Arial, Helvetica, sans-serif'
    fontSize: "13px"
    fontWeight: 500
  header-label-desktop:
    fontFamily: '"Rubik Variable", "Segoe UI", Arial, Helvetica, sans-serif'
    fontSize: "14px"
    fontWeight: 500
  menu-title:
    fontFamily: '"Rubik Variable", "Segoe UI", Arial, Helvetica, sans-serif'
    fontSize: "20px"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "-0.025em"
  menu-navigation:
    fontFamily: '"Rubik Variable", "Segoe UI", Arial, Helvetica, sans-serif'
    fontSize: "16px"
    fontWeight: 500
  display:
    fontFamily: '"Rubik Variable", "Segoe UI", Arial, Helvetica, sans-serif'
    fontSize: "clamp(36px, 4.6vw, 64px)"
    fontWeight: 600
    lineHeight: 1.08
    letterSpacing: "-0.035em"
  body:
    fontFamily: '"Rubik Variable", "Segoe UI", Arial, Helvetica, sans-serif'
    fontSize: "16px"
    lineHeight: 1.65
  metadata:
    fontFamily: '"Rubik Variable", "Segoe UI", Arial, Helvetica, sans-serif'
    fontSize: "12px"
    lineHeight: 1.6
  catalogue-headline:
    fontSize: "clamp(26px, 3vw, 36px)"
    fontWeight: 600
    lineHeight: 1.15
  account-headline:
    fontSize: "clamp(28px, 3vw, 34px)"
    lineHeight: 1.2
  brand:
    fontSize: "32px"
    fontWeight: 700
    letterSpacing: "-0.04em"
rounded:
  working-card: "16px"
  hero-desktop: "24px"
  control: "12px"
  panel: "20px"
spacing:
  compact: "8px"
  control: "12px"
  header-block: "14px"
  panel: "20px"
  desktop-gap: "24px"
  section: "clamp(32px, 5vw, 64px)"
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
  catalogue-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.working-card}"
  catalogue-field:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.control}"
    padding: "12px"
---

# Design System: Mesto

## Overview

**Creative North Star: "Existing Mesto identity"**

This records the inherited Mesto identity across the shared header, home/catalogue, authentication, account/profile editor, public profile and messaging presentation. The user retained the concept, colors and fonts. The geometric mark, architectural illustration and six selectable palettes remain intact. No new visual identity or shipping raster asset was chosen.

Hierarchy follows existing tasks: introduction before catalogue, identity before details, and editing before settings. Working surfaces use quiet borders and consistent spacing instead of stacked frames. This record describes the sampled scope, not every feature.

**Key Characteristics:**

- Semantic colors shared by light/dark modes and named palettes.
- One compact navigation row with city and a labelled account action.
- Secondary preferences grouped in an opaque, non-modal anchored panel.
- Russian and Hebrew layouts, including logical spacing and RTL.
- Compact catalogue entries, single-frame public profiles and grouped editing tasks.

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
asset. Page display uses the same inherited family and the fluid display role above.

The observed size ramp also includes 13px catalogue descriptions, 14px labels, 16px catalogue names (22px line-height), 18px editor section headings (600/1.35), 22px message-empty headings, 30px authentication headings, fluid 30–40px public names and the 36px account/profile name step. The 32px wordmark remains distinct from the home title's 64px fluid endpoint. Supporting metadata remains 12px, without invented uppercase kickers. Intro copy is bounded at 54ch; public biography is 66ch with 1.7 line-height.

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

The introduction remains first, with one column below 768px and a 1.3fr/0.7fr split above; the retained architectural illustration is hidden below that breakpoint. Hero padding scales from 24px to 56px. Catalogue section spacing scales from 32px to 64px. Filters form one working surface: mobile has two columns with full-width query/actions. Compact result cards use 52px identity images (initials on the specialist tone when no photo) and a responsive 1/2/3/4-column grid. Each card shows name, category in primary, a cleaned two-line summary (no phones, emoji or list markers), then a footer with service area, Israel-time open status and an arrow to the profile. Contact buttons stay on the profile page.

Authentication uses one 28rem maximum surface, with 28px padding and 36px from 768px. From 1024px the account shell has a 200px sidebar, 40px gap and logical end separator; the editor uses a 1.2fr/0.8fr form/preview split. Form padding is 20px on mobile and 24px otherwise. Real editor section headings and separators replace nested working cards. Public profiles span the full width in the specialist's palette: an edge-to-edge cover (210/280/340px) with a floating back pill, a centred identity (112px avatar overlapping the cover, name, category, open-now and area chips) that moves to a start-aligned row from 1024px, then one contact row (primary Write plus 48px icon actions for call, WhatsApp and share) that docks to the bottom of phone screens once scrolled past. Content sits in an 880px column: a sideways work strip and a joined price list, then about (clamped), schedule (today on phones, full week from 1024px) and service area; from 1024px these form a 1.4fr/1fr split. Message threads are separator rows; the chat log remains a bounded surface.

Logical start/end alignment and inline spacing support Hebrew RTL; explicit phone values retain LTR. Review evidence is the 18 settled captures in .impeccable/review/site: home, public, login, account, editor and messages at 1440px Russian, 390px Russian and 390px Hebrew dark. These captures do not certify every route or state.

## Elevation & Depth

The header rests on the page with a single bottom separator and no shadow. The actual floating settings panel uses structural elevation:
`0 16px 48px color-mix(in srgb, var(--foreground) 16%, transparent)`.
Shared buttons, surface cards, catalogue, authentication and profile wrappers suppress resting shadows in interface.css. Catalogue hover changes color without translation or lift. Isolated pre-existing avatar shadows are not a general elevation rule.

## Shapes

Shared buttons/contact actions use control; catalogue/filter/editor/chat working surfaces use working-card. Popup, mobile hero and authentication use panel; desktop hero uses hero-desktop. Personal profile frames retain the palette-driven --profile-radius token, with circular avatars. In the verified tea palette, public body, account panel and editor preview all compute to 32px (--profile-radius: 2rem); other palettes retain their declared token. Unlayered profile CSS overrides the Tailwind rounded utility classes. Editor fields retain their inherited radius rather than receiving an invented global control override. Existing brand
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

### Shared controls and catalogue

Primary buttons use primary/primary-foreground; outline buttons use background and border. Shared buttons have 44px minimum targets, with 48px intro/auth/contact actions. Shared button and catalogue color/border feedback uses 140ms ease, without decorative entrance or moving reading content. Existing disabled, focus and invalid states remain. Placeholders mix foreground/surface; carets use primary. Danger remains reserved for existing errors and blocked feedback; selected states and publication feedback use existing primary tints.

Catalogue cards are flat with 16px corners; fine-pointer hover changes border to primary and mixes surface with muted. A plain divider status row precedes compact cards. Editor groups use 18px section headings and top separators. Personal palette, cover and real media remain personal; public cover/body form one frame, with no duplicate outer frame. Works placeholders use horizontal separators. Message empty states align to start; threads use bottom separators, ownership uses logical alignment and tonal backgrounds.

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
- **Don't** restore floating hero annotations or redundant nested profile frames.
- **Don't** replace the retained concept, font family, palette values or personal profile appearance during presentation refinement.
- **Don't** generalize isolated legacy decoration or avatar shadows into rules for new surfaces.
