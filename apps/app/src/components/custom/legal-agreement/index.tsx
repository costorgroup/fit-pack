'use client';

import type { TLegalDocument } from '@fitpack/api-client';
import { t } from '@fitpack/i18n';
import { Checkbox, LegalDocumentDialog } from '@fitpack/ui-web';
import { useState } from 'react';
import { SError, SGroup, SRead } from './styles';
import type { TLegalAgreementProps } from './types';

/**
 * Sign-up confirmations (ADR 037): accept the terms and acknowledge the privacy policy as two
 * separate, unchecked boxes naming the exact versions. Each document opens in a dialog, so the
 * form keeps what was typed. Optional consents never appear here.
 */
export const LegalAgreement = ({ documents, checked, onChange, error }: TLegalAgreementProps) => {
  const [reading, setReading] = useState<TLegalDocument | null>(null);
  return (
    <SGroup aria-describedby={error ? 'legal-agreement-error' : undefined}>
      <legend>Pre otvaranja naloga</legend>
      {documents.map((doc) => (
        <div key={doc.id} style={{ display: 'contents' }}>
          <Checkbox
            label={t(
              doc.requiredAction === 'ACCEPTED' ? 'legal.acceptTerms' : 'legal.acknowledgePrivacy',
              { version: doc.versionLabel },
            )}
            checked={checked[doc.id] === true}
            onChange={(event) => onChange(doc.id, event.target.checked)}
          />
          <SRead type="button" aria-haspopup="dialog" onClick={() => setReading(doc)}>
            Pročitaj: {doc.title}
          </SRead>
        </div>
      ))}
      {error && <SError id="legal-agreement-error">{error}</SError>}
      <LegalDocumentDialog
        open={reading !== null}
        onClose={() => setReading(null)}
        document={reading}
        fallbackTitle={reading?.title ?? ''}
      />
    </SGroup>
  );
};
