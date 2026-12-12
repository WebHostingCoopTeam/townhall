---
name: Townhall (Web Hosting Cooperative)
description: Member governance app — proposals, voting, forum, bylaws, ledger. Operate/app-UI mode.
# Site deltas only. The grand source is @webhostingcoop/whc-theme
# (https://github.com/WebHostingCoopTeam/whc-theme): its DESIGN.md,
# tokens.css (--whc-*), tailwind-v4.css (@theme), and base.css are
# normative for palette, type, and shape. Tokens below are ONLY the
# townhall overrides on top of that source; anything not listed
# here inherits the theme package unchanged.
colors:
  # No palette overrides. App uses theme primary-50..900,
  # accent-50..900, ink/text/muted/bg/surface/border tokens.
  # Semantic exceptions retained from the incumbent UI (not brand):
  danger: "#e11d48"    # rose-600: destructive actions, errors
  warning: "#d97706"   # amber-600: pending/attention states
  category: "#9333ea"  # purple-600: forum category/promoted markers
rounded:
  # Override: townhall pins every radius step to the legacy WHC
  # 3-4px scale in globals.css @theme (theme default whc=6px,
  # whc-lg=12px). Pills (rounded-full) stay for avatars/badges.
  xs: "3px"
  sm: "3px"
  md: "4px"
  lg: "4px"
  xl: "4px"
  2xl: "4px"
---

# Design System: Townhall

Grand source: **@webhostingcoop/whc-theme** —
<https://github.com/WebHostingCoopTeam/whc-theme> (DESIGN.md +
`tokens.css` + `tailwind-v4.css` + `base.css`). This file records
only where townhall differs or how the shared system is applied in
this app. If this file and the theme package disagree on a token
value, the package wins and this file is stale.

Mode: **Operate / app-UI**. Townhall is a working governance tool
for cooperative members, not a marketing surface: density,
scannability, and state clarity (proposal status, vote counts,
ledger height) outrank expression. The one expressive moment is
the dashboard hero on the brand gradient.

## Overview

- Stack: Next 15.5.12, React 19, Tailwind v4 (CSS-first). Theme
  enters via one import in `apps/townhall/src/app/globals.css`:
  `@import "@webhostingcoop/whc-theme/tailwind-v4.css"` (it imports
  tailwindcss + tokens itself — never also import `tailwindcss`),
  plus `base.css`. No `tailwind.config.js`.
- Raleway loads via `next/font/google` in the root layout and is
  exposed as `--font-raleway`, which the theme's `--whc-font-sans`
  token reads. Do not add another font.
- Cross-site chrome (shared Header/Footer, theme chooser, dark
  mode) comes from whc-theme when integrated; the app Navbar
  (auth state, section nav) remains townhall-owned. Blog link:
  <https://blog.webhosting.coop>.

## Colors

Inherited from whc-theme; townhall usage deltas:

- Brand gradient `from-primary-800 to-primary-500`
  (#083f59 → #0c719e): Navbar, dashboard hero, footer, promoted-
  proposal banner. White/primary-50 text on it, accent-300 for
  icons and eyebrow labels.
- Accent (accent-400 #efa649, hover accent-200 #fad35c) is
  reserved for the primary call to action on a surface (Vote,
  LDAP Login) and small brand marks. One accent CTA per view.
- Body: theme bg #f8f7f4, text #333; cards white with
  neutral-200 borders. Neutral scale replaces the old slate.
- Semantic colors are not brand and stay literal Tailwind:
  rose = danger/error, amber = warning/pending, purple = forum
  category/promoted. Do not recolor these to primary/accent —
  members read them as status.
- Dark code/hash panels (bylaw text, ledger hashes) stay
  neutral-900 with neutral-100 mono text: terminal convention,
  deliberate exception to the brand surfaces.

## Typography

Inherited (Raleway via theme token). App hierarchy: page titles
`text-2xl/3xl font-extrabold tracking-tight`, section titles
`text-lg font-bold`, body `text-sm`, metadata `text-xs`
neutral-500. Mono (`font-mono`) only for hashes, IDs, and code —
never for prose. Numbers that members compare (vote counts,
block height) are `font-bold` at `text-2xl` in metric cards.

## Layout

- Container `max-w-7xl` with `px-4 sm:px-6 lg:px-8`; main
  vertical rhythm `py-8`, sections `space-y-8`.
- Dashboard: hero, 2/4-col metric row, then 7/5 two-column grid
  (proposals / forum) collapsing to one column on mobile.
- Navbar is sticky; below `md` section links move to a
  horizontally scrolling second row. Auth state (LDAP user /
  login CTA) is always visible top-right.
- Every list surface has three states and all three are designed:
  loading (spinner + plain-language status), empty (named empty
  state with next action, e.g. "No discussions found in this
  category"), populated. Never ship a bare blank region.

## Elevation & Depth

Flat with borders first: white cards, `border-neutral-200`,
`shadow-sm` at most. `shadow-md/xl` only on the gradient hero
and sticky navbar. No glassmorphism, no layered drop shadows.

## Shapes

Site override: all radius steps pinned to 3–4px (see frontmatter)
for the legacy WHC squared look, including cards and buttons.
`rounded-full` only for avatars, status dots, and pill badges.

## Components

- Buttons: accent = primary CTA; primary-800 = secondary dark
  action; white/10 outline on gradient surfaces; neutral outline
  on light surfaces. Focus is always visible: `focus:ring-2
  focus:ring-primary-500` on inputs (never amber), theme
  `:focus-visible` outline elsewhere. Skip-to-content link in the
  root layout; `aria-current="page"` on active nav links.
- Status chips: tinted bg + darker text + border of the same hue
  (e.g. `bg-amber-50 text-amber-800 border-amber-200`), `text-[11px]`
  semibold. Status meaning must survive without color (text label
  always present).
- VotingProgressBar and DiffViewer keep their incumbent
  structure; only palette tokens changed (primary/neutral).
- Motion: transitions only (`transition` on hover states);
  `prefers-reduced-motion` collapses animation/transition
  durations in globals.css. No entrance choreography — Operate
  mode.

## Do's and Don'ts

- Do pull every brand value from whc-theme tokens/utilities
  (`primary-*`, `accent-*`, `bg-bg`, `text-ink`, …). Don't
  hardcode brand hexes in components; the only literals allowed
  are the semantic exceptions above.
- Do keep routes, API shapes, and governance copy truthful:
  design polish never invents features, counts, or member data.
- Don't reintroduce emerald/sky/slate/indigo palette classes or a
  `tailwind.config.js`; don't import `tailwindcss` directly.
- Don't use accent for warnings or rose for brand emphasis.
- Dark mode and theme presets arrive via whc-theme (`.dark`
  variant + chooser); don't hand-roll a local dark palette.
