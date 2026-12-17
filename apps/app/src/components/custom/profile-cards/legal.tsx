'use client';

import type { TLegalDocument } from '@fitpack/api-client';
import { t } from '@fitpack/i18n';
import { Button, Card, LegalDocumentDialog, Skeleton, useCookieConsent } from '@fitpack/ui-web';
import { useState } from 'react';
import { useActiveLegalDocuments } from '@/lib/legal';
import { SActions, SCardTitle, SHint, SStack } from './styles';

const dateFormat = new Intl.DateTimeFormat('sr-Latn-RS', { dateStyle: 'medium' });

/** Cookie settings and the legal documents in force (ADR 037). */
export const LegalCard = () => {
  const consent = useCookieConsent();
  const documents = useActiveLegalDocuments();
  const [reading, setReading] = useState<TLegalDocument | null>(null);
  return (
    <Card as="section" padding="lg" aria-labelledby="legal-docs">
      <SStack>
        <SCardTitle id="legal-docs">Kolačići i pravni dokumenti</SCardTitle>
        <SHint>
          {consent.hasOptional
            ? 'Izaberite koje dodatne tehnologije dozvoljavate u ovom pregledaču. Izbor možete promeniti bilo kada.'
            : 'Na ovom sajtu koristimo samo neophodne tehnologije (prijava, bezbednost, tema). Popis je u podešavanjima kolačića.'}
        </SHint>
        <SActions>
          <Button variant="outline" onClick={consent.openPreferences}>
            {t('cookies.settings')}
          </Button>
        </SActions>
        {documents.isPending ? (
          <Skeleton height={64} />
        ) : documents.data?.length ? (
          <SActions>
            {documents.data.map((doc) => (
              <Button key={doc.id} variant="ghost" onClick={() => setReading(doc)}>
                {doc.title} · {doc.versionLabel}
                {doc.effectiveAt ? ` (${dateFormat.format(new Date(doc.effectiveAt))})` : ''}
              </Button>
            ))}
          </SActions>
        ) : (
          <SHint>{t('legal.notPublished')}</SHint>
        )}
      </SStack>
      <LegalDocumentDialog
        open={reading !== null}
        onClose={() => setReading(null)}
        document={reading}
        fallbackTitle={reading?.title ?? ''}
      />
    </Card>
  );
};
