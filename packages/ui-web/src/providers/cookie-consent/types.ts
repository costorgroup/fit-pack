import type {
  TConsentApplication,
  TConsentConfig,
  TConsentDecision,
  TConsentState,
} from '@fitpack/contracts';
import type { ReactNode } from 'react';

/** Browser storage an integration leaves behind, removed when its consent is withdrawn. */
export type TConsentCleanup = {
  /** First-party cookies JavaScript can delete (never HttpOnly or third-party cookies). */
  cookies?: readonly { name: string | RegExp; domain?: string; path?: string }[];
  localStorage?: readonly (string | RegExp)[];
  sessionStorage?: readonly (string | RegExp)[];
};

/**
 * A reviewed, code-defined optional integration (analytics, marketing…). Nothing runs from
 * the admin registry: only adapters listed here can ever load, and only with consent for their
 * category. `enable` must be idempotent; `disable` must stop collection and remove listeners.
 */
export type TConsentIntegration = {
  /** Matches `integrationKey` of its registry entries. */
  key: string;
  /** Consent category key that must be granted, e.g. `analytics`. */
  category: string;
  enable: () => void | Promise<void>;
  disable: () => void;
  cleanup?: TConsentCleanup;
  /** The SDK cannot be fully stopped in the page: reload after withdrawal. */
  reloadOnRevoke?: boolean;
};

export type TRecordConsentInput = {
  revisionId: string;
  app: TConsentApplication;
  decision: TConsentDecision;
  choices: Record<string, boolean>;
  consentId: string;
};

export type TCookieConsentProviderProps = {
  app: TConsentApplication;
  /** Published configuration for this app; `null` when none is published (404). */
  loadConfiguration: () => Promise<TConsentConfig | null>;
  /** Server receipt; must reject on failure (409 stale revision included). */
  recordConsent: (input: TRecordConsentInput) => Promise<unknown>;
  /** Link to the cookie policy (website path or absolute URL). */
  policyHref: string;
  integrations?: readonly TConsentIntegration[];
  /** Keeps the first-visit banner hidden, e.g. while a required legal review is open. */
  bannerHidden?: boolean;
  children: ReactNode;
};

export type TCookieConsentContextValue = TConsentState & {
  app: TConsentApplication;
  /** `loading` until the configuration arrives; `unavailable` if it cannot be loaded. */
  status: 'loading' | 'ready' | 'unavailable';
  config: TConsentConfig | null;
  policyHref: string;
  hasConsent: (category: string) => boolean;
  /** Category → stored choice (for the dialog); only explicit grants are true. */
  saved: Readonly<Record<string, boolean>>;
  acceptAll: () => Promise<boolean>;
  rejectAll: () => Promise<boolean>;
  save: (selection: Readonly<Record<string, boolean>>) => Promise<boolean>;
  saving: boolean;
  error: string | null;
  preferencesOpen: boolean;
  openPreferences: () => void;
  closePreferences: () => void;
  bannerHidden: boolean;
};
