# ADR 006 — Visual language: type, color, radii, elevation and the component kit

- Status: Accepted (design refresh after Phase 1, revised the same day)
- Date: 2026-11-25

## Context

The Phase 0 theme read as a generic admin template (system font, small uniform radii, grey
outlines). The product owner asked for a smooth, rounded food-delivery look, then pointed at
neateat.app as the reference: its lime "leaf" green, cream backgrounds, Poppins/DM Sans
typography, transparent sticky navigation and store buttons. Constraints that still apply:
WCAG 2.2 AA, brand accent controlled by brand admins (ADR 001), Serbian Latin, Emotion-only
styling on web and native, one component vocabulary on both platforms.

## Decision

1. **Type** (self-hosted, no runtime font CDN):
   - Poppins 500–700 for headings, buttons and brand (`typography.display`).
   - DM Sans for body text (`typography.fonts`).
   - M PLUS U for nutrition values, prices and counters (`typography.numeric`; chosen by the
     product owner over DM Mono — proportional, so tables use tabular-nums where supported).
   - Web: `@fontsource/*` imported once via `@fitpack/ui-web/fonts`. Native:
     `@expo-google-fonts/*`, 10 static faces loaded with `expo-font`. Android cannot
     synthesize weights for custom fonts, so native faces carry only a per-weight
     `fontFamily`; native text spreads a face instead of setting `fontWeight`.
   - Neither Poppins nor DM Sans has Cyrillic; adding Cyrillic later needs a font change.
2. **Color** (accent and logo replaced by ADR 036): default accent `#8CDF25` (bright lime) on warm cream/olive neutrals
   (`#F7F6F1` background, `#25271E` text). Product decision (2026-11-25): buttons carry
   **white** text. White on `#8CDF25` is 1.65:1, so the theme's `white` preference deepens the
   fill toward black just until white reaches 4.5:1 (`accent.solid` ≈ `#4D7B14`); the exact
   brand color is `accent.brand`, used for the logo tile, glows, tints, highlights and
   illustrations (never under text). An `auto` preference (keep the exact fill, pick white or
   ink) exists for brands that want it. Emails apply the same rule. Text-less indicators (switch track, radio dot,
   progress, nav underline) use `accent.strong`, which reaches 3:1 on every surface. A warm
   `highlight` orange marks promotions and "new"; it never carries meaning alone.
   Guarded data migrations move the seeded brand row only if it still has an old default.
3. **Radii** `xs 8 · sm 12 · md 16 · lg 24 · xl 32 · full`: containers are rounder than their
   contents. Inputs `md`, cards `lg`, parent panels/sheets/hero `xl`. Buttons, chips, badges,
   segmented controls and tabs are pills. `Card` derives its radius from its padding.
4. **Elevation over outlines**: hairline `border.subtle` + soft layered warm shadows; filled
   buttons get a glow in their own color; text-like controls keep a ≥ 3:1 resting border
   (WCAG 1.4.11) and show a 2px ring + soft halo on focus.
5. **Component kit** (same names and variants on web and native): Button
   (`primary | secondary | outline | ghost | danger | danger-soft`, sizes `sm | md | lg`),
   IconButton, Input (start/end adornments), PasswordInput, Textarea (counter), Select (web:
   native `<select>`; native: bottom sheet), Checkbox, RadioGroup (`list | cards`), Switch,
   SegmentedControl, Chip (toggle), QuantityStepper, Badge, Avatar, ProgressBar, Alert, Card;
   web also Spinner, Skeleton, Table. Real inputs sit on top of drawn visuals so pointer,
   keyboard and assistive tech hit the native control. Galleries: `/ui-kit` in the customer
   web app and the "UI komponente" screen in the mobile app (both development-only).
6. **Website**: sticky header, transparent over the hero and frosted after scrolling; logo
   left, links centered, actions right. Store buttons appear when brand settings hold store
   URLs; otherwise they render as "uskoro" notes, never dead links. The website does not read
   the user's session. "Prijava" opens the customer app, which forwards signed-in users to
   their dashboard. This keeps marketing pages cacheable and outside the auth surface.
7. **Hero visual**: an SVG meal illustration (no licensed photography yet) with floating
   nutrition cards. Animation is CSS-only: count-up via a registered `@property` integer
   with a counter, a ring that draws itself, growing bars, and a float loop. It all sits
   behind `prefers-reduced-motion: no-preference`. The values are captioned as an example
   and exposed as one `role="img"` description.

## Consequences

- One token change restyles all apps; app code uses `theme.radii`, `theme.shadows`,
  `typography.fonts/display/mono` and kit components rather than literals.
- `backdrop-filter` creates a containing block for `position: fixed` descendants, so the
  customer web app bar only blurs from `md` up (its phone tab bar is fixed inside it).
- Replace the simplified store glyphs with the official badges, and the illustration with
  real food photography, when those assets exist.
