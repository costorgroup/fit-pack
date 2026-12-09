'use client';

import { t } from '@fitpack/i18n';
import { Badge } from '../../ui/badge';
import { Card } from '../../ui/card';
import { SDescription, SStatus, SStatusText, STitle, SWrapper } from './styles';
import type { TModulePlaceholderProps } from './types';

/**
 * Honest route shell for modules that are not implemented yet. States the delivering phase
 * instead of rendering fake data.
 */
export const ModulePlaceholder = ({ title, description, phase }: TModulePlaceholderProps) => (
  <SWrapper>
    <STitle>{title}</STitle>
    {description && <SDescription>{description}</SDescription>}
    <Card as="section" aria-label={t('shell.inProgressTitle')}>
      <SStatus>
        <Badge tone="highlight">{`Faza ${phase}`}</Badge>
        <SStatusText>
          <strong>{t('shell.inProgressTitle')}</strong>
          <span>{t('shell.inProgressBody', { phase })}</span>
        </SStatusText>
      </SStatus>
    </Card>
  </SWrapper>
);
