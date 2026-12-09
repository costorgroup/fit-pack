import type { TIconName } from '@fitpack/theme';

/** Bar height, its gap to the screen edge, and the extra room content keeps above it. */
export const TAB_BAR_HEIGHT = 64;
export const TAB_BAR_EDGE = 12;
export const TAB_BAR_CONTENT_GAP = 16;
export const ICON_SIZE = 44;

/** Frosted glass per mode (the blur sits under this tint; Android uses the fallback alone). */
export const GLASS = {
  light: {
    tint: 'rgba(255, 255, 255, 0.35)',
    fallback: 'rgba(255, 255, 255, 0.94)',
    border: 'rgba(28, 33, 19, 0.10)',
    active: 'rgba(28, 33, 19, 0.08)',
    blur: 'systemUltraThinMaterialLight',
  },
  dark: {
    tint: 'rgba(0, 0, 0, 0.18)',
    fallback: 'rgba(28, 28, 30, 0.94)',
    border: 'rgba(255, 255, 255, 0.12)',
    active: 'rgba(255, 255, 255, 0.14)',
    blur: 'systemUltraThinMaterialDark',
  },
} as const;

/** Icon per tab route (same icons as the web customer navigation). */
export const TAB_ICONS: Record<string, TIconName> = {
  index: 'home',
  menu: 'menu',
  calendar: 'calendar',
  deliveries: 'deliveries',
  profile: 'profile',
};
