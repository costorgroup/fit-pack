import type { TMessageKey } from '@fitpack/i18n';
import { neutrals, type TThemeMode } from '@fitpack/theme';

export const THEME_MODE_OPTIONS: ReadonlyArray<{
  value: TThemeMode;
  labelKey: TMessageKey;
  hintKey: TMessageKey;
}> = [
  { value: 'light', labelKey: 'theme.light', hintKey: 'theme.lightHint' },
  { value: 'dark', labelKey: 'theme.dark', hintKey: 'theme.darkHint' },
  { value: 'system', labelKey: 'theme.system', hintKey: 'theme.systemHint' },
];

/** Fixed colors so each card previews its own mode, whatever mode is active now. */
export const PREVIEW_COLORS = {
  light: {
    canvas: neutrals.light.background,
    surface: neutrals.light.surfacePrimary,
    ink: neutrals.light.textPrimary,
    line: neutrals.light.borderSubtle,
  },
  dark: {
    canvas: neutrals.dark.background,
    surface: neutrals.dark.surfacePrimary,
    ink: neutrals.dark.textPrimary,
    line: neutrals.dark.borderSubtle,
  },
} as const;
