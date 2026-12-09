import { t } from '@fitpack/i18n';
import { Card } from '../../ui/card';
import { SBadge, SDescription, SStatusBody, SStatusTitle, STitle } from './styles';
import type { TModulePlaceholderProps } from './types';

export const ModulePlaceholder = ({ title, description, phase }: TModulePlaceholderProps) => (
  <>
    <STitle accessibilityRole="header">{title}</STitle>
    {description ? <SDescription>{description}</SDescription> : null}
    <Card>
      <SBadge>{`Faza ${phase}`}</SBadge>
      <SStatusTitle>{t('shell.inProgressTitle')}</SStatusTitle>
      <SStatusBody>{t('shell.inProgressBody', { phase })}</SStatusBody>
    </Card>
  </>
);
