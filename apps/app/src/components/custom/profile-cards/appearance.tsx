'use client';

import { t } from '@fitpack/i18n';
import { Card, ThemeModeSwitch } from '@fitpack/ui-web';
import { SCardTitle, SHint } from './styles';

/** Light / dark / system with previews; saved on the account and on this device. */
export const AppearanceCard = () => (
  <Card as="section">
    <SCardTitle>{t('theme.label')}</SCardTitle>
    <SHint>Izbor se čuva na nalogu i na ovom uređaju.</SHint>
    <ThemeModeSwitch />
  </Card>
);
