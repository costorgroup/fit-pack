'use client';

import { useId } from 'react';
import { useT } from '../../../providers/locale';
import { useThemeMode } from '../../../providers/theme-mode';
import { Button } from '../../ui/button';
import { Icon } from '../../ui/icon';
import { Modal } from '../../ui/modal';
import { ThemePreview } from '../theme-preview';
import { PREVIEW_COLORS } from '../theme-preview/data';
import { THEME_CHOICES } from './data';
import { SCaption, SCheck, SChoice, SChoices, SInput, SLabel } from './styles';
import type { TThemeModalProps } from './types';

/** Light / dark / system as previewed cards; the choice applies immediately. */
export const ThemeModal = ({ open, onClose }: TThemeModalProps) => {
  const t = useT();
  const { mode, setMode } = useThemeMode();
  const name = useId();
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('theme.modalTitle')}
      description={t('theme.modalDescription')}
      size="lg"
      actions={
        <Button onClick={onClose} data-autofocus>
          {t('theme.done')}
        </Button>
      }
    >
      <SChoices role="radiogroup" aria-label={t('theme.label')}>
        {THEME_CHOICES.map((choice) => (
          <SChoice key={choice.value}>
            <SInput
              type="radio"
              name={name}
              value={choice.value}
              checked={mode === choice.value}
              onChange={() => setMode(choice.value)}
              aria-label={t(choice.labelKey)}
            />
            <ThemePreview
              colors={PREVIEW_COLORS[choice.value === 'dark' ? 'dark' : 'light']}
              split={choice.value === 'system' ? PREVIEW_COLORS.dark : undefined}
            />
            <SCaption>
              <SLabel>
                <strong>{t(choice.labelKey)}</strong>
                <span>{t(choice.hintKey)}</span>
              </SLabel>
              <SCheck aria-hidden="true">
                <Icon name="check" size={12} strokeWidth={3} />
              </SCheck>
            </SCaption>
          </SChoice>
        ))}
      </SChoices>
    </Modal>
  );
};

ThemeModal.displayName = 'ThemeModal';
