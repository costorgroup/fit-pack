import type { TLegalDocument } from '@fitpack/api-client';

export type TLegalAgreementProps = {
  /** Required documents in force (terms: accept, privacy policy: acknowledge). */
  documents: readonly TLegalDocument[];
  checked: Readonly<Record<string, boolean>>;
  onChange: (id: string, value: boolean) => void;
  error?: string;
};
