'use client';

import { t } from '@fitpack/i18n';
import { useThemeMode } from '../../../providers/theme-mode';
import { SegmentedControl } from '../../ui/segmented-control';
import { THEME_MODE_OPTIONS } from './data';
import type { TThemeModeSwitchProps } from './types';

/** Light / dark / system preference as a segmented radio group (keyboard accessible). */
export const ThemeModeSwitch = ({ className }: TThemeModeSwitchProps) => {
  const { mode, setMode } = useThemeMode();
  return (
    <SegmentedControl
      className={className}
      legend={t('theme.label')}
      value={mode}
      onChange={setMode}
      options={THEME_MODE_OPTIONS.map((option) => ({
        value: option.value,
        label: t(option.labelKey),
      }))}
    />
  );
};
