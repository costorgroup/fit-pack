import type { TMessageKey } from '@fitpack/i18n';
import type { TThemeMode } from '@fitpack/theme';

export const THEME_MODE_OPTIONS: ReadonlyArray<{ value: TThemeMode; labelKey: TMessageKey }> = [
  { value: 'light', labelKey: 'theme.light' },
  { value: 'dark', labelKey: 'theme.dark' },
  { value: 'system', labelKey: 'theme.system' },
];
