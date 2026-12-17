import type { TBadgeTone } from '@fitpack/ui-web';

export const LEGAL_KEY = ['admin', 'legal', 'documents'] as const;
export const LEGAL_STATS_KEY = ['admin', 'legal', 'stats'] as const;

export const TYPE_LABELS: Record<string, string> = {
  TERMS_AND_CONDITIONS: 'Uslovi korišćenja',
  PRIVACY_POLICY: 'Politika privatnosti',
  COOKIE_POLICY: 'Politika kolačića',
};

export const ACTION_LABELS: Record<string, string> = {
  ACCEPTED: 'prihvatilo',
  ACKNOWLEDGED: 'potvrdilo upoznatost',
  NONE: 'samo informacija',
};

export const STATUS: Record<string, { label: string; tone: TBadgeTone }> = {
  DRAFT: { label: 'Nacrt', tone: 'neutral' },
  ACTIVE: { label: 'Na snazi', tone: 'success' },
  SUPERSEDED: { label: 'Zamenjena', tone: 'info' },
  DISCARDED: { label: 'Odbačena', tone: 'danger' },
};

export const MARKDOWN_HINT =
  'Dozvoljeno: naslovi (## i ###), pasusi, liste (- ), **podebljano**, _kurziv_ i veze [tekst](https://…), [tekst](mailto:…) ili [tekst](/putanja). HTML nije dozvoljen.';

export const emptyDraft = (type = 'TERMS_AND_CONDITIONS') => ({
  type,
  versionLabel: '',
  title: TYPE_LABELS[type] ?? '',
  content: '',
  changeSummary: '',
  requiresReview: true,
});
export type TDraftForm = ReturnType<typeof emptyDraft>;
