'use client';

import { createContext, useContext } from 'react';
import type { TCookieConsentContextValue } from './types';

export const CookieConsentContext = createContext<TCookieConsentContextValue | null>(null);

/** Consent state and actions; `hasConsent(key)` is the only check integrations should use. */
export const useCookieConsent = (): TCookieConsentContextValue => {
  const context = useContext(CookieConsentContext);
  if (!context) throw new Error('useCookieConsent must be used inside <CookieConsentProvider>.');
  return context;
};

/** Like `useCookieConsent`, but `null` outside a provider (shared shells). */
export const useOptionalCookieConsent = () => useContext(CookieConsentContext);
