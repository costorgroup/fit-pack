'use client';

import { useT } from '../../../providers/locale';
import { useOptionalCookieConsent } from '../../../providers/cookie-consent/context';
import { Button } from '../../ui/button';
import { Icon } from '../../ui/icon';
import { SActions, SBadge, SBanner, SBody } from './styles';

/**
 * First-visit cookie banner. Shown only while optional technologies are offered and no valid
 * decision exists; it does not block the page and stays until a choice is made (no close
 * button: closing is not a choice). "Only necessary" is exactly as prominent as "Accept all".
 */
export const CookieConsentBanner = () => {
  const t = useT();
  const consent = useOptionalCookieConsent();
  if (
    !consent ||
    consent.status !== 'ready' ||
    !consent.needsDecision ||
    consent.preferencesOpen ||
    consent.bannerHidden
  ) {
    return null;
  }
  return (
    <SBanner aria-labelledby="fp-consent-title" aria-describedby="fp-consent-body">
      <SBadge aria-hidden="true">
        <Icon name="cookie" size={24} />
      </SBadge>
      <SBody>
        <h2 id="fp-consent-title">{t('cookies.bannerTitle')}</h2>
        <p id="fp-consent-body">
          {t('cookies.bannerBody')} <a href={consent.policyHref}>{t('cookies.policyLink')}</a>
        </p>
        {consent.error && <p role="alert">{consent.error}</p>}
        <SActions>
          <Button variant="ghost" onClick={consent.openPreferences} disabled={consent.saving}>
            {t('cookies.customize')}
          </Button>
          <Button
            variant="secondary"
            onClick={() => void consent.rejectAll()}
            disabled={consent.saving}
          >
            {t('cookies.necessaryOnly')}
          </Button>
          <Button
            variant="secondary"
            onClick={() => void consent.acceptAll()}
            loading={consent.saving}
          >
            {t('cookies.acceptAll')}
          </Button>
        </SActions>
      </SBody>
    </SBanner>
  );
};

CookieConsentBanner.displayName = 'CookieConsentBanner';
