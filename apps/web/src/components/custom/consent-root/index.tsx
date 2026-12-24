'use client';

import { createApiClient, createConsentTransport } from '@fitpack/api-client';
import { CookieConsentProvider } from '@fitpack/ui-web';
import type { ReactNode } from 'react';
import { CONSENT_INTEGRATIONS } from '@/lib/consent-integrations';
import { publicEnv } from '@/lib/public-env';
import { routes } from '@/lib/routes';
import { useHref } from '../locale-provider';

const transport = createConsentTransport(createApiClient({ baseUrl: publicEnv.apiUrl }), 'WEBSITE');

/** Cookie consent for the website (its own decision; the app and admin keep theirs). */
export const ConsentRoot = ({ children }: { children: ReactNode }) => {
  const href = useHref();
  return (
    <CookieConsentProvider
      app="WEBSITE"
      loadConfiguration={transport.loadConfiguration}
      recordConsent={transport.recordConsent}
      policyHref={href(routes.cookies)}
      integrations={CONSENT_INTEGRATIONS}
    >
      {children}
    </CookieConsentProvider>
  );
};
