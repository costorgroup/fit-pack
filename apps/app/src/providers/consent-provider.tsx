'use client';

import { createConsentTransport } from '@fitpack/api-client';
import { CookieConsentProvider } from '@fitpack/ui-web';
import type { ReactNode } from 'react';
import { api } from '@/lib/api';
import { CONSENT_INTEGRATIONS } from '@/lib/consent-integrations';
import { publicEnv } from '@/lib/env';

const transport = createConsentTransport(api, 'APP');

/** Cookie consent for app.fitpack.rs (its own decision, separate from the website's). */
export const ConsentProvider = ({ children }: { children: ReactNode }) => (
  <CookieConsentProvider
    app="APP"
    loadConfiguration={transport.loadConfiguration}
    recordConsent={transport.recordConsent}
    policyHref={`${publicEnv.websiteUrl}/cookies`}
    integrations={CONSENT_INTEGRATIONS}
  >
    {children}
  </CookieConsentProvider>
);
