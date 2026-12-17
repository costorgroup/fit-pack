# ADR 036 — New logo and emerald accent

- Status: Accepted (supersedes the lime default and placeholder leaf tile of ADR 006)
- Date: 2026-12-17

## Context

FitPack has a new logo — a cube with an "fp" monogram and a meal lid with a leaf, next to a
lowercase "fitpack" wordmark. On deep green `#004B3B` it is drawn with mint `#D1F2EB` lines and an
emerald `#01A07E` outline. Lime is gone. The brand palette is deep green (the dark variant), emerald (the accent) and
mint (text on deep green). Until now the apps showed a leaf in a tile in
the accent color, with the company name in text.

## Decision

- **Accent**: `DEFAULT_ACCENT_HEX` is emerald `#01A07E` (`BRAND_COLORS` in `@fitpack/theme`).
  The existing contrast rules derive the rest: buttons `#008468` with white text, links and
  focus `#007058` (light) / `#0DA584` (dark), and a light soft tint of about `#CCECE5` (close to
  mint). Migration `20261219090000_brand_accent_emerald` moves the
  seeded brand row if it still has an old default; custom accents stay.
- **Logo data**: `@fitpack/theme/logo.ts` holds the artwork as paths. Each mark part has the
  role `ink` (the lines) or `outline`. `palette.logo.ink` is mint in dark mode and deep green
  on light surfaces, where mint would not show. `palette.logo.outline` is always emerald. `createLogoSvg` makes stand-alone markup.
- **Components**: `BrandLogo` in `ui-web` draws the mark + wordmark, or the mark alone with
  `markOnly` (the dashboard rail). The company name stays as visually hidden text. `ui-native`
  has its own `BrandLogo`; the mobile onboarding header shows the mark.
- **Brand panel** on the auth screens uses deep green instead of dark olive, and its text and
  logo lines are mint.
- **Favicons**: `src/app/icon.svg` in app, admin and web shows the mark (mint and emerald) on a
  deep-green rounded square.

- **Mobile icon and splash** (`apps/mobile/assets`):
  - `icon.png` (1024, deep green to the edges, no transparency) is the iOS and store icon.
  - The Android adaptive icon uses a transparent foreground inside the 66% safe zone, the
    background colour `#004B3B` and a white monochrome layer for themed icons.
  - `expo-splash-screen` shows the mark on deep green in light and dark mode. The mark fits
    inside Android 12's circular splash crop.
  - Android notifications use a white silhouette of the mark, tinted emerald.

## Consequences

- The wordmark is artwork. A different `companyName` changes only the accessible name, not
  the letters drawn.
- `PublicBrandSetting.logoLightUrl/logoDarkUrl` are still not used.
- E-mails still show the name as text, because inline SVG is not reliable in mail clients. A
  hosted PNG logo would be needed for that.
