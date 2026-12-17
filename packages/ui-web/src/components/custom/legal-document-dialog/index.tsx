'use client';

import { t } from '@fitpack/i18n';
import { Alert } from '../../ui/alert';
import { Button } from '../../ui/button';
import { Modal } from '../../ui/modal';
import { Skeleton } from '../../ui/skeleton';
import { LegalMarkdown } from '../legal-markdown';
import type { TLegalDocumentDialogProps } from './types';

const dateFormat = new Intl.DateTimeFormat('sr-Latn-RS', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

/** Reads a legal document without leaving the page (e.g. during sign-up; the form stays). */
export const LegalDocumentDialog = ({
  open,
  onClose,
  document,
  loading = false,
  fallbackTitle,
}: TLegalDocumentDialogProps) => (
  <Modal
    open={open}
    onClose={onClose}
    size="lg"
    title={document?.title ?? fallbackTitle}
    description={
      document
        ? t('legal.version', {
            version: document.versionLabel,
            date: document.effectiveAt ? dateFormat.format(new Date(document.effectiveAt)) : '—',
          })
        : undefined
    }
    actions={
      <Button onClick={onClose} data-autofocus>
        {t('theme.done')}
      </Button>
    }
  >
    {loading ? (
      <Skeleton height={240} />
    ) : document ? (
      <>
        {document.pendingLegalReview && <Alert tone="warning">{t('legal.draftNotice')}</Alert>}
        <LegalMarkdown content={document.content} nested />
      </>
    ) : (
      <Alert tone="warning">{t('legal.notPublished')}</Alert>
    )}
  </Modal>
);

LegalDocumentDialog.displayName = 'LegalDocumentDialog';
