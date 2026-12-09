# ADR 002 — Emotion Native theming with Expo

- Status: Accepted (Phase 0)
- Date: 2026-11-25

## Context

The mobile app (Expo SDK 58, React Native 0.88) must share theme tokens with the web apps
without sharing DOM components. React Native styles are not CSS: no CSS variables, media queries,
pseudo-selectors or string units.

## Decision

1. **Shared tokens, platform-specific themes.** `@fitpack/theme` exposes one `TTheme` type and the
   Emotion `Theme` augmentation used by both platforms. Web gets CSS-variable colors; native gets
   concrete hex colors from the same `createPalette(mode, accent)`. Every dimension scale has a
   numeric twin for native (`spacingNumber`, `radii.mdNumber`, `typography.sizesNumber`).
2. **Theme resolution on device.** `NativeThemeProvider` (`packages/ui-native`) resolves
   light/dark/system against `useColorScheme()`, rebuilds the theme when the mode or brand accent
   changes, and exposes `isReady` so the root layout renders nothing until the stored preference
   is read (no flash on cold start).
3. **Storage boundary.** The provider takes a `TThemePreferenceStorage` adapter. The app supplies
   AsyncStorage for this non-sensitive preference only. Credentials always use
   `expo-secure-store` (`apps/mobile/src/lib/secure-session.ts`).
4. **Pressable styling.** `@emotion/native` styles an inner `View`, and the `Pressable` render
   function passes `pressed` into it as a prop. Pressed/disabled visuals stay explicit and typed
   instead of depending on how a styled `Pressable` merges function-style `style` props.
5. **Accessibility is explicit.** Native components set `accessibilityRole`, `accessibilityState`
   (disabled/busy/checked), labels and live regions themselves.

## Consequences

- Visual language is shared; layouts are native (tabs, stacks, scroll views), not pixel copies.
- Verified: `tsc`, `jest-expo` + React Native Testing Library 14 component tests, and Metro
  bundling of Hermes bundles for iOS and Android (`pnpm --filter @fitpack/mobile build`).
- Not yet verified on a simulator or device in this environment (no Xcode simulators or Android
  SDK installed). See `docs/implementation-status.md`.
