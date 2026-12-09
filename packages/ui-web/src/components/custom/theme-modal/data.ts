import type { TMessageKey } from '@fitpack/i18n';
import type { TThemeMode } from '@fitpack/theme';

export const THEME_CHOICES: ReadonlyArray<{
  value: TThemeMode;
  labelKey: TMessageKey;
  hintKey: TMessageKey;
}> = [
  { value: 'light', labelKey: 'theme.light', hintKey: 'theme.lightHint' },
  { value: 'dark', labelKey: 'theme.dark', hintKey: 'theme.darkHint' },
  { value: 'system', labelKey: 'theme.system', hintKey: 'theme.systemHint' },
];
