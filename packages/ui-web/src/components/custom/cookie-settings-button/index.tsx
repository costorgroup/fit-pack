'use client';

import { useT } from '../../../providers/locale';
import { useOptionalCookieConsent } from '../../../providers/cookie-consent/context';
import { Icon } from '../../ui/icon';
import { IconButton } from '../../ui/icon-button';
import type { TCookieSettingsButtonProps } from './types';

/** Opens the cookie preferences dialog at any time (also before a first choice). */
export const CookieSettingsButton = ({
  className,
  variant = 'ghost',
}: TCookieSettingsButtonProps) => {
  const t = useT();
  const consent = useOptionalCookieConsent();
  if (!consent) return null;
  return (
    <IconButton
      className={className}
      label={t('cookies.settings')}
      variant={variant}
      icon={<Icon name="cookie" />}
      aria-haspopup="dialog"
      onClick={consent.openPreferences}
    />
  );
};

CookieSettingsButton.displayName = 'CookieSettingsButton';
