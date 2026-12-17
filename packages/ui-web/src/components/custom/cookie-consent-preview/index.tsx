'use client';

import type { TConsentConfig } from '@fitpack/contracts';
import { t } from '@fitpack/i18n';
import { useState } from 'react';
import { Alert } from '../../ui/alert';
import { Button } from '../../ui/button';
import { Icon } from '../../ui/icon';
import { SActions, SBadge, SBody } from '../cookie-consent-banner/styles';
import { CookieCategoryList } from '../cookie-preferences-modal/list';
import { SFrame, SPreview } from './styles';

/**
 * What visitors of one application will see for a configuration (admin preview before
 * publishing). Static: it reads and writes no consent and loads nothing.
 */
export const CookieConsentPreview = ({ config }: { config: TConsentConfig }) => {
  const [selection, setSelection] = useState<Record<string, boolean>>({});
  const optional = config.categories.filter((c) => !c.required);
  return (
    <SPreview>
      {optional.length > 0 ? (
        <SFrame aria-label="Pregled banera">
          <SBadge aria-hidden="true">
            <Icon name="cookie" size={24} />
          </SBadge>
          <SBody>
            <h2>{t('cookies.bannerTitle')}</h2>
            <p>
              {t('cookies.bannerBody')} <a href="#preview">{t('cookies.policyLink')}</a>
            </p>
            <SActions>
              <Button variant="ghost" tabIndex={-1}>
                {t('cookies.customize')}
              </Button>
              <Button variant="secondary" tabIndex={-1}>
                {t('cookies.necessaryOnly')}
              </Button>
              <Button variant="secondary" tabIndex={-1}>
                {t('cookies.acceptAll')}
              </Button>
            </SActions>
          </SBody>
        </SFrame>
      ) : (
        <Alert tone="info">
          Baner se ne prikazuje: za ovu aplikaciju nema dodatnih kategorija. Podešavanja (ikonica
          kolačića) prikazuju samo neophodne tehnologije.
        </Alert>
      )}
      <CookieCategoryList
        categories={config.categories}
        selection={selection}
        onChange={(key, value) => setSelection((s) => ({ ...s, [key]: value }))}
      />
    </SPreview>
  );
};

CookieConsentPreview.displayName = 'CookieConsentPreview';
