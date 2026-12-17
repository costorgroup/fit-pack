'use client';

import { t } from '@fitpack/i18n';
import { useState } from 'react';
import { Alert } from '../../ui/alert';
import { Button } from '../../ui/button';
import { Checkbox } from '../../ui/checkbox';
import { Modal } from '../../ui/modal';
import { LegalMarkdown } from '../legal-markdown';
import { SDecline, SFullText, SLinks, SMeta, SSection, SSections, SSummary } from './styles';
import type { TLegalReviewDialogProps, TLegalReviewItem } from './types';

const dateFormat = new Intl.DateTimeFormat('sr-Latn-RS', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const titleFor = (items: readonly TLegalReviewItem[]) => {
  const types = new Set(items.map((i) => i.document.type));
  if (types.size === 1 && types.has('TERMS_AND_CONDITIONS')) return t('legal.reviewTitleTerms');
  if (types.size === 1 && types.has('PRIVACY_POLICY')) return t('legal.reviewTitlePrivacy');
  return t('legal.reviewTitle');
};

/**
 * Required review of updated terms / privacy policy (ADR 037). It cannot be dismissed (no
 * close button, Escape or backdrop), but always offers a way out: sign out, and support.
 * Terms are accepted and the privacy policy is acknowledged with separate checkboxes; the app
 * unlocks only after the server confirms.
 */
export const LegalReviewDialog = ({
  open,
  items,
  onConfirm,
  onSignOut,
  documentHref,
  supportHref,
  links = [],
  error,
}: TLegalReviewDialogProps) => {
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [expanded, setExpanded] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [failed, setFailed] = useState(false);
  const ready = items.length > 0 && items.every((i) => checked[i.document.id]);

  const submit = async () => {
    if (!ready || submitting) return;
    setSubmitting(true);
    setFailed(false);
    try {
      await onConfirm(items.map((i) => ({ documentVersionId: i.document.id, action: i.action })));
      setChecked({});
    } catch {
      setFailed(true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => undefined}
      dismissible={false}
      role="alertdialog"
      size="lg"
      title={titleFor(items)}
      description={t('legal.reviewIntro')}
      actions={
        <>
          <Button variant="ghost" onClick={onSignOut} disabled={submitting}>
            {t('legal.decline')}
          </Button>
          <Button onClick={() => void submit()} loading={submitting} disabled={!ready}>
            {t('legal.confirm')}
          </Button>
        </>
      }
    >
      <SSections>
        {(error || failed) && <Alert tone="danger">{error ?? t('legal.saveFailed')}</Alert>}
        {items.map((item) => {
          const doc = item.document;
          const isOpen = expanded.includes(doc.id);
          const textId = `fp-legal-${doc.id}`;
          return (
            <SSection key={doc.id} aria-labelledby={`${textId}-title`}>
              <h3 id={`${textId}-title`}>{doc.title}</h3>
              <SMeta>
                {t('legal.version', {
                  version: doc.versionLabel,
                  date: doc.effectiveAt ? dateFormat.format(new Date(doc.effectiveAt)) : '—',
                })}
              </SMeta>
              {doc.pendingLegalReview && <Alert tone="warning">{t('legal.draftNotice')}</Alert>}
              {doc.changeSummary && (
                <SSummary>
                  <strong>{t('legal.whatChanged')}</strong>
                  {doc.changeSummary}
                </SSummary>
              )}
              <SLinks>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={textId}
                  onClick={() =>
                    setExpanded((list) =>
                      isOpen ? list.filter((id) => id !== doc.id) : [...list, doc.id],
                    )
                  }
                >
                  {t(isOpen ? 'legal.hideFull' : 'legal.readFull')}
                </button>
                <a href={documentHref(item)} target="_blank" rel="noopener noreferrer">
                  {t('legal.openInNewTab')}
                </a>
              </SLinks>
              <SFullText
                id={textId}
                hidden={!isOpen}
                tabIndex={0}
                role="document"
                aria-label={doc.title}
              >
                {isOpen && <LegalMarkdown content={doc.content} nested />}
              </SFullText>
              <Checkbox
                label={t(
                  item.action === 'ACCEPTED' ? 'legal.acceptTerms' : 'legal.acknowledgePrivacy',
                  { version: doc.versionLabel },
                )}
                checked={checked[doc.id] === true}
                disabled={submitting}
                onChange={(event) => setChecked((c) => ({ ...c, [doc.id]: event.target.checked }))}
              />
            </SSection>
          );
        })}
        <SDecline>
          {t('legal.declineHint')} <a href={supportHref}>{t('legal.support')}</a>
          {links.map((link) => (
            <span key={link.href}>
              {' · '}
              <a href={link.href}>{link.label}</a>
            </span>
          ))}
        </SDecline>
      </SSections>
    </Modal>
  );
};

LegalReviewDialog.displayName = 'LegalReviewDialog';
