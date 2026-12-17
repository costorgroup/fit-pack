import { createHash } from 'node:crypto';

/** Mirrors LEGAL_DOCUMENT_TYPES / LEGAL_REQUIRED_ACTIONS in @fitpack/contracts (ADR 037). */
export const LEGAL_TYPES = ['TERMS_AND_CONDITIONS', 'PRIVACY_POLICY', 'COOKIE_POLICY'] as const;
export type TLegalType = (typeof LEGAL_TYPES)[number];
export type TLegalAction = 'ACCEPTED' | 'ACKNOWLEDGED';

/** Customers confirm these; the cookie policy is information only (no gate). */
export const REQUIRED_ACTIONS: Readonly<Partial<Record<TLegalType, TLegalAction>>> = {
  TERMS_AND_CONDITIONS: 'ACCEPTED',
  PRIVACY_POLICY: 'ACKNOWLEDGED',
};

export const LEGAL_TYPE_LABELS: Readonly<Record<TLegalType, string>> = {
  TERMS_AND_CONDITIONS: 'Uslovi korišćenja',
  PRIVACY_POLICY: 'Politika privatnosti',
  COOKIE_POLICY: 'Politika kolačića',
};

/** Evidence of the exact text: SHA-256 over the title and the body. */
export const hashLegalContent = (title: string, content: string): string =>
  createHash('sha256').update(`${title}\n\n${content}`, 'utf8').digest('hex');

const SAFE_LINK = /^(https:\/\/|mailto:|\/(?!\/))/i;
const LINK = /\[[^\]]*\]\(([^)\s]*)\)/g;
const HTML_TAG = /<\/?[a-z][\s\S]*?>/i;

/**
 * Legal texts are limited Markdown, rendered by our own parser (never as HTML). Raw HTML and
 * unsafe link schemes are refused outright so nothing ambiguous is ever published.
 */
export const legalContentProblems = (content: string): string[] => {
  const problems: string[] = [];
  if (HTML_TAG.test(content)) problems.push('HTML oznake nisu dozvoljene; koristite Markdown.');
  for (const match of content.matchAll(LINK)) {
    const href = match[1] ?? '';
    if (!SAFE_LINK.test(href)) {
      problems.push(`Veza „${href.slice(0, 60)}” nije dozvoljena (samo https://, mailto: i /).`);
    }
  }
  return problems;
};

/** A version customers must confirm and which earlier records still count. */
export type TRequirement = {
  type: TLegalType;
  action: TLegalAction;
  versionId: string;
  /** The active version, or (non-material update) any published version of the type. */
  acceptableIds: readonly string[];
};

/** Requirements not covered by the person's records. */
export const outstandingRequirements = (
  requirements: readonly TRequirement[],
  records: readonly { documentVersionId: string; action: TLegalAction }[],
): TRequirement[] =>
  requirements.filter(
    (requirement) =>
      !records.some(
        (record) =>
          record.action === requirement.action &&
          requirement.acceptableIds.includes(record.documentVersionId),
      ),
  );

/** Stable fingerprint of the requirement set, for caching "this person is up to date". */
export const requirementsFingerprint = (requirements: readonly TRequirement[]): string =>
  requirements
    .map((r) => `${r.type}:${r.versionId}:${r.acceptableIds.length}`)
    .sort()
    .join('|');
