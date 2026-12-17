/**
 * Legal documents (ADR 037). Terms are accepted (a contract); the privacy policy is
 * acknowledged (a notice, never a GDPR consent). The cookie policy is information only: its
 * updates go through the cookie consent workflow, not through a sign-in gate.
 */
export const LEGAL_DOCUMENT_TYPES = [
  'TERMS_AND_CONDITIONS',
  'PRIVACY_POLICY',
  'COOKIE_POLICY',
] as const;
export type TLegalDocumentType = (typeof LEGAL_DOCUMENT_TYPES)[number];

export const LEGAL_ACCEPTANCE_ACTIONS = ['ACCEPTED', 'ACKNOWLEDGED'] as const;
export type TLegalAcceptanceAction = (typeof LEGAL_ACCEPTANCE_ACTIONS)[number];

/** Documents a customer must confirm, and how. Other types are never gated. */
export const LEGAL_REQUIRED_ACTIONS: Readonly<
  Partial<Record<TLegalDocumentType, TLegalAcceptanceAction>>
> = {
  TERMS_AND_CONDITIONS: 'ACCEPTED',
  PRIVACY_POLICY: 'ACKNOWLEDGED',
};

export const LEGAL_DOCUMENT_LABELS: Readonly<Record<TLegalDocumentType, string>> = {
  TERMS_AND_CONDITIONS: 'Uslovi korišćenja',
  PRIVACY_POLICY: 'Politika privatnosti',
  COOKIE_POLICY: 'Politika kolačića',
};

/** Website paths of the version in force (each also lists earlier versions). */
export const LEGAL_DOCUMENT_PATHS: Readonly<Record<TLegalDocumentType, string>> = {
  TERMS_AND_CONDITIONS: '/terms',
  PRIVACY_POLICY: '/privacy',
  COOKIE_POLICY: '/cookies',
};

/** Checkbox wording, kept separate for the two actions so neither implies the other. */
export const LEGAL_ACTION_LABELS: Readonly<Record<TLegalAcceptanceAction, string>> = {
  ACCEPTED: 'Prihvatam',
  ACKNOWLEDGED: 'Upoznat/a sam sa',
};

export const isLegalDocumentType = (value: unknown): value is TLegalDocumentType =>
  typeof value === 'string' && (LEGAL_DOCUMENT_TYPES as readonly string[]).includes(value);
