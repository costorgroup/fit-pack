'use client';

import { createConsentTransport } from '@fitpack/api-client';
import { CookieConsentProvider } from '@fitpack/ui-web';
import type { ReactNode } from 'react';
import { api } from '@/lib/api';
import { CONSENT_INTEGRATIONS } from '@/lib/consent-integrations';
import { publicEnv } from '@/lib/env';

const transport = createConsentTransport(api, 'ADMIN');

/** Cookie consent for admin.fitpack.rs (its own decision). */
export const ConsentProvider = ({ children }: { children: ReactNode }) => (
  <CookieConsentProvider
    app="ADMIN"
    loadConfiguration={transport.loadConfiguration}
    recordConsent={transport.recordConsent}
    policyHref={`${publicEnv.websiteUrl}/cookies`}
    integrations={CONSENT_INTEGRATIONS}
  >
    {children}
  </CookieConsentProvider>
);
