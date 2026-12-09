import { DEFAULT_ACCENT_HEX, neutrals } from '@fitpack/theme';
import type { TThemePreviewColors } from './types';

/** Fixed colors so each option previews its own mode, whatever mode is active now. */
export const PREVIEW_COLORS: Record<'light' | 'dark', TThemePreviewColors> = {
  light: {
    canvas: neutrals.light.background,
    surface: neutrals.light.surfacePrimary,
    ink: neutrals.light.textPrimary,
    accent: DEFAULT_ACCENT_HEX,
  },
  dark: {
    canvas: neutrals.dark.background,
    surface: neutrals.dark.surfacePrimary,
    ink: neutrals.dark.textPrimary,
    accent: DEFAULT_ACCENT_HEX,
  },
};
