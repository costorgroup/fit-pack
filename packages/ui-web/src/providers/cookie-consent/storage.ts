import {
  CONSENT_COOKIE_NAME,
  CONSENT_MAX_AGE_DAYS,
  parseStoredConsent,
  serializeStoredConsent,
  type TStoredConsent,
} from '@fitpack/contracts';
import type { TConsentCleanup } from './types';

const PATTERN = new RegExp(`(?:^|;\\s*)${CONSENT_COOKIE_NAME}=([^;]*)`);

/** This browser's stored decision for this origin; anything unreadable counts as none. */
export const readConsentCookie = (): TStoredConsent | null => {
  try {
    const match = PATTERN.exec(document.cookie);
    return match ? parseStoredConsent(decodeURIComponent(match[1] ?? '')) : null;
  } catch {
    return null;
  }
};

/** First-party, host-only, strictly necessary: it only remembers the choice itself. */
export const writeConsentCookie = (consent: TStoredConsent) => {
  try {
    const secure = window.location.protocol === 'https:' ? ';secure' : '';
    document.cookie = `${CONSENT_COOKIE_NAME}=${serializeStoredConsent(consent)};path=/;max-age=${
      CONSENT_MAX_AGE_DAYS * 86_400
    };samesite=lax${secure}`;
  } catch {
    // Applies for this page view.
  }
};

/** Random v4 UUID; `randomUUID` is missing on insecure origins (e.g. a LAN IP in dev). */
export const newConsentId = (): string => {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

const matches = (name: string, pattern: string | RegExp) =>
  typeof pattern === 'string' ? name === pattern : pattern.test(name);

/** Hosts a cookie may have been set for: this host and each parent domain. */
const candidateDomains = (domain?: string) => {
  if (domain) return [domain];
  const parts = window.location.hostname.split('.');
  return ['', ...parts.slice(0, -1).map((_, i) => `.${parts.slice(i).join('.')}`)];
};

/**
 * Removes what JavaScript can remove: first-party cookies (for every domain/path they may use)
 * and web storage keys. HttpOnly and third-party cookies are out of reach by design; the
 * cookie policy explains how those expire.
 */
export const cleanupStorage = (cleanup: TConsentCleanup | undefined) => {
  if (!cleanup) return;
  try {
    const names = document.cookie
      .split(';')
      .map((part) => part.split('=')[0]?.trim() ?? '')
      .filter(Boolean);
    for (const rule of cleanup.cookies ?? []) {
      for (const name of names.filter((n) => matches(n, rule.name))) {
        for (const domain of candidateDomains(rule.domain)) {
          for (const path of [rule.path ?? '/', window.location.pathname]) {
            document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=${path}${
              domain ? `;domain=${domain}` : ''
            }`;
          }
        }
      }
    }
    for (const [storage, rules] of [
      [window.localStorage, cleanup.localStorage],
      [window.sessionStorage, cleanup.sessionStorage],
    ] as const) {
      if (!rules?.length) continue;
      for (const key of Object.keys(storage)) {
        if (rules.some((rule) => matches(key, rule))) storage.removeItem(key);
      }
    }
  } catch {
    // Storage may be blocked; nothing to remove then.
  }
};
