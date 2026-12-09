# ADR 001 — Emotion with the Next.js App Router

- Status: Accepted (Phase 0)
- Date: 2026-11-25

## Context

The spec makes Emotion (`@emotion/react`, `@emotion/styled`) the only styling solution and requires
SEO-quality server-rendered public pages with light/dark/system themes and an admin-controlled
brand accent. Emotion's runtime uses React context, so styled components cannot be React Server
Components, and naive App Router setups either ship unstyled HTML or flash the wrong theme.

## Decision

1. **SSR style collection.** `EmotionRegistry` (`packages/ui-web/src/providers/emotion-registry`)
   creates an Emotion cache (key `fp`) and uses `useServerInsertedHTML` to flush the styles
   produced by each streamed chunk into the HTML. Server HTML is fully styled before hydration.
2. **Client boundary.** `WebProviders` is the single `'use client'` boundary in each app layout
   (registry → `ThemeModeProvider` → `GlobalStyles`). Every component that uses `styled` is a
   client module (`'use client'` in its `index.tsx`). Client components still render on the
   server, so page copy remains in the initial HTML for SEO. Pages, layouts and data fetching stay
   Server Components and pass serializable props down.
3. **Colors as CSS variables.** The web Emotion theme (`createWebTheme`) carries
   `var(--fp-…)` references instead of hex values. `ThemeHead` (a Server Component, no Emotion)
   inlines a stylesheet defining every variable for light, system-dark
   (`prefers-color-scheme`) and explicit dark (`html[data-theme="dark"]`). Consequences:
   - the theme object is identical on server and client: no hydration mismatches;
   - switching modes changes one attribute and never re-renders styled components;
   - the brand accent from `GET /v1/public/brand` is applied server-side with ISR caching.
4. **No flash of the wrong theme.** A tiny inline, render-blocking script in `<head>` applies an
   explicit stored choice (`localStorage['fp-theme-mode']`) before first paint. "System" means no
   attribute at all, so pure CSS follows the OS. `<html suppressHydrationWarning>` covers only
   that attribute.
5. **Accessible accents.** The palette generator enforces WCAG 2.2 contrast: 3:1 for the accent
   against every surface and 4.5:1 for text on the accent, adjusting the hue's lightness if
   needed. The spec's example `#278A58` yields 4.44:1 with white text, so it renders as
   `#258354` in light mode.

## Consequences

- No `css` prop (avoids a custom JSX runtime in Next); use `styled` only.
- Emotion runs on the client for interactive components. Pages that are mostly static still
  hydrate a small client tree; measure Core Web Vitals once real content exists.
- Verified by Playwright: no console/hydration errors, correct server-rendered colors, persisted
  dark choice applied before hydration, system mode following `prefers-color-scheme`.
