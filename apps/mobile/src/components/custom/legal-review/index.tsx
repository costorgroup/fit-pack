import type { TLegalStatus } from '@fitpack/api-client';
import { ApiError, unwrap } from '@fitpack/api-client';
import { t } from '@fitpack/i18n';
import { Alert, Button, Checkbox } from '@fitpack/ui-native';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Linking, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SBodyText, SCardTitle, SHint, SLinkText, STitle } from '../form-layout';
import { LegalMarkdown } from '../legal-markdown';
import { SContent, SFooter, SFullText, SPage, SSection, SSummary } from './styles';
import { api } from '@/lib/api';
import { mobileEnv } from '@/lib/env';
import { LEGAL_STATUS_KEY } from '@/lib/legal';
import { usePublicBrand } from '@/lib/use-public-brand';

type TItem = TLegalStatus['outstanding'][number];

const dateFormat = new Intl.DateTimeFormat('sr-Latn-RS', { dateStyle: 'long' });
const WEB_PATH: Record<string, string> = {
  TERMS_AND_CONDITIONS: '/terms',
  PRIVACY_POLICY: '/privacy',
  COOKIE_POLICY: '/cookies',
};

/**
 * Required review of updated terms / privacy policy on the phone (ADR 037). A full-screen
 * dialog that the back button cannot close; signing out and support are always offered.
 */
export const LegalReview = ({ items, onSignOut }: { items: TItem[]; onSignOut: () => void }) => {
  const queryClient = useQueryClient();
  const brand = usePublicBrand();
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [expanded, setExpanded] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = items.length > 0 && items.every((i) => checked[i.document.id]);
  const types = new Set(items.map((i) => i.document.type));
  const title =
    types.size === 1 && types.has('TERMS_AND_CONDITIONS')
      ? t('legal.reviewTitleTerms')
      : types.size === 1 && types.has('PRIVACY_POLICY')
        ? t('legal.reviewTitlePrivacy')
        : t('legal.reviewTitle');

  const confirm = async () => {
    setSaving(true);
    setError(null);
    try {
      const next = await unwrap(
        api.POST('/v1/legal/acceptances', {
          body: {
            items: items.map((i) => ({ documentVersionId: i.document.id, action: i.action })),
          },
        }),
      );
      queryClient.setQueryData(LEGAL_STATUS_KEY, next);
      if (next.allowed) {
        setChecked({});
        void queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'legal' });
      }
    } catch (e) {
      if (e instanceof ApiError && e.code === 'LEGAL_VERSION_STALE') {
        setChecked({});
        setError(t('legal.stale'));
        void queryClient.invalidateQueries({ queryKey: LEGAL_STATUS_KEY });
      } else {
        setError(t('legal.saveFailed'));
      }
    } finally {
      setSaving(false);
    }
  };

  const support = brand.data?.supportEmail
    ? `mailto:${brand.data.supportEmail}`
    : `${mobileEnv.websiteUrl}/contact`;

  return (
    <Modal
      visible
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={() => undefined}
    >
      <SPage>
        <SafeAreaView style={{ flex: 1 }} edges={['top', 'left', 'right']}>
          <SContent contentContainerStyle={{ padding: 16, gap: 16 }}>
            <STitle accessibilityRole="header">{title}</STitle>
            <SHint>{t('legal.reviewIntro')}</SHint>
            {error ? <Alert tone="danger" message={error} /> : null}
            {items.map((item) => {
              const doc = item.document;
              const open = expanded.includes(doc.id);
              return (
                <SSection key={doc.id}>
                  <SCardTitle accessibilityRole="header">{doc.title}</SCardTitle>
                  <SHint>
                    {t('legal.version', {
                      version: doc.versionLabel,
                      date: doc.effectiveAt ? dateFormat.format(new Date(doc.effectiveAt)) : '—',
                    })}
                  </SHint>
                  {doc.pendingLegalReview ? (
                    <Alert tone="warning" message={t('legal.draftNotice')} />
                  ) : null}
                  {doc.changeSummary ? (
                    <SSummary>
                      <SBodyText style={{ fontWeight: '700' }}>{t('legal.whatChanged')}</SBodyText>
                      <SBodyText>{doc.changeSummary}</SBodyText>
                    </SSummary>
                  ) : null}
                  <SLinkText
                    accessibilityRole="button"
                    accessibilityState={{ expanded: open }}
                    onPress={() =>
                      setExpanded((list) =>
                        open ? list.filter((id) => id !== doc.id) : [...list, doc.id],
                      )
                    }
                  >
                    {t(open ? 'legal.hideFull' : 'legal.readFull')}
                  </SLinkText>
                  {open ? (
                    <SFullText>
                      <LegalMarkdown content={doc.content} />
                    </SFullText>
                  ) : null}
                  <SLinkText
                    accessibilityRole="link"
                    onPress={() =>
                      void Linking.openURL(
                        `${mobileEnv.websiteUrl}/legal${WEB_PATH[doc.type] ?? '/terms'}/versions/${doc.id}`,
                      )
                    }
                  >
                    {t('legal.openInNewTab')}
                  </SLinkText>
                  <Checkbox
                    label={t(
                      item.action === 'ACCEPTED' ? 'legal.acceptTerms' : 'legal.acknowledgePrivacy',
                      { version: doc.versionLabel },
                    )}
                    checked={checked[doc.id] === true}
                    onChange={(value) => setChecked((c) => ({ ...c, [doc.id]: value }))}
                  />
                </SSection>
              );
            })}
            <SHint>{t('legal.declineHint')}</SHint>
            <SLinkText accessibilityRole="link" onPress={() => void Linking.openURL(support)}>
              {t('legal.support')}
            </SLinkText>
          </SContent>
          <SafeAreaView edges={['bottom']}>
            <SFooter>
              <Button
                label={t('legal.confirm')}
                fullWidth
                loading={saving}
                disabled={!ready || saving}
                onPress={() => void confirm()}
              />
              <Button label={t('legal.decline')} variant="ghost" fullWidth onPress={onSignOut} />
            </SFooter>
          </SafeAreaView>
        </SafeAreaView>
      </SPage>
    </Modal>
  );
};

/** Shown when the status cannot be checked: locked with a retry, never silently unlocked. */
export const LegalStatusError = ({
  onRetry,
  onSignOut,
}: {
  onRetry: () => void;
  onSignOut: () => void;
}) => (
  <Modal
    visible
    animationType="fade"
    presentationStyle="fullScreen"
    onRequestClose={() => undefined}
  >
    <SPage>
      <SafeAreaView style={{ flex: 1, padding: 16, gap: 16, justifyContent: 'center' }}>
        <Alert tone="danger" message={t('legal.statusFailed')} />
        <Button label={t('common.retry')} fullWidth onPress={onRetry} />
        <Button label="Odjavi se" variant="ghost" fullWidth onPress={onSignOut} />
      </SafeAreaView>
    </SPage>
  </Modal>
);
