'use client';

import { useState } from 'react';
import { useT } from '../../../providers/locale';
import { useThemeMode } from '../../../providers/theme-mode';
import { IconButton } from '../../ui/icon-button';
import { ThemeModal } from '../theme-modal';
import { ThemeModeIcon } from '../theme-mode-icon';
import { THEME_MODE_LABELS } from './data';
import type { TThemeButtonProps } from './types';

/**
 * Icon-only theme control (sun / moon / monitor) that opens the same theme modal as the app
 * and admin. The icon comes from CSS, so it is right before hydration.
 */
export const ThemeButton = ({ className, variant = 'ghost' }: TThemeButtonProps) => {
  const t = useT();
  const { mode } = useThemeMode();
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton
        className={className}
        label={t('theme.menuButton', { mode: t(THEME_MODE_LABELS[mode]) })}
        variant={variant}
        icon={<ThemeModeIcon />}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      />
      <ThemeModal open={open} onClose={() => setOpen(false)} />
    </>
  );
};

ThemeButton.displayName = 'ThemeButton';
