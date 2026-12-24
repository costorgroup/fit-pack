'use client';

import { DEFAULT_COMPANY_NAME } from '@fitpack/theme';
import { useState } from 'react';
import { useOptionalCookieConsent } from '../../../providers/cookie-consent/context';
import { useT } from '../../../providers/locale';
import { Alert } from '../../ui/alert';
import { Button } from '../../ui/button';
import { Modal } from '../../ui/modal';
import { Skeleton } from '../../ui/skeleton';
import { BrandTile } from '../brand-tile';
import { CookieCategoryList } from './list';
import { SPolicy } from './styles';

/**
 * Cookie preferences: one switch per purpose (necessary is always on and cannot be changed),
 * each expandable to the technologies behind it. Opens with the saved choices; closing
 * without saving changes nothing.
 */
export const CookiePreferencesModal = () => {
  const t = useT();
  const consent = useOptionalCookieConsent();
  const [draft, setDraft] = useState<Record<string, boolean>>({});
  const [openedFor, setOpenedFor] = useState(false);
  const open = consent?.preferencesOpen ?? false;
  if (open !== openedFor) {
    setOpenedFor(open);
    if (open && consent) {
      setDraft({ ...consent.saved });
    }
  }
  if (!consent) return null;

  const finish = async (action: () => Promise<boolean>) => {
    if (await action()) consent.closePreferences();
  };
  const categories = consent.config?.categories ?? [];

  return (
    <Modal
      open={open}
      onClose={consent.closePreferences}
      size="lg"
      media={<BrandTile companyName={DEFAULT_COMPANY_NAME} />}
      title={t('cookies.modalTitle')}
      description={
        <>
          {t('cookies.modalDescription')}{' '}
          <SPolicy href={consent.policyHref}>{t('cookies.policyLink')}</SPolicy>
        </>
      }
      actions={
        consent.hasOptional ? (
          <>
            <Button
              variant="secondary"
              onClick={() => void finish(consent.rejectAll)}
              disabled={consent.saving}
            >
              {t('cookies.necessaryOnly')}
            </Button>
            <Button
              variant="secondary"
              onClick={() => void finish(consent.acceptAll)}
              disabled={consent.saving}
            >
              {t('cookies.acceptAll')}
            </Button>
            <Button onClick={() => void finish(() => consent.save(draft))} loading={consent.saving}>
              {t('cookies.save')}
            </Button>
          </>
        ) : (
          <Button onClick={consent.closePreferences} data-autofocus>
            {t('theme.done')}
          </Button>
        )
      }
    >
      {consent.error && <Alert tone="danger">{consent.error}</Alert>}
      {consent.status === 'loading' && <Skeleton height={160} />}
      {consent.status === 'unavailable' && <Alert tone="info">{t('cookies.unavailable')}</Alert>}
      {consent.status === 'ready' && !consent.hasOptional && (
        <Alert tone="info">{t('cookies.onlyNecessaryInUse')}</Alert>
      )}
      {categories.length > 0 && (
        <CookieCategoryList
          categories={categories}
          selection={draft}
          onChange={(key, value) => setDraft((d) => ({ ...d, [key]: value }))}
          disabled={consent.saving}
        />
      )}
    </Modal>
  );
};

CookiePreferencesModal.displayName = 'CookiePreferencesModal';
