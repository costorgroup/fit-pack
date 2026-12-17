'use client';

import { t } from '@fitpack/i18n';
import { Alert, Button, SessionSplash } from '@fitpack/ui-web';
import type { Route } from 'next';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useSession } from '@/lib/session';
import { LegalGate } from '../legal-gate';
import type { TAuthGateProps } from './types';

/**
 * Client-side gate for private pages (ADR 003: session cookies live on the API host, so the
 * Next server and proxy cannot see them). Until the session is confirmed only the loading screen
 * shows, never the app frame. Private data always comes from the API, which authorizes it.
 */
export const AuthGate = ({ companyName, children }: TAuthGateProps) => {
  const session = useSession();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (session.data === null)
      router.replace(`/login?next=${encodeURIComponent(pathname)}` as Route);
  }, [session.data, router, pathname]);

  if (session.isError) {
    return (
      <SessionSplash companyName={companyName}>
        <Alert
          tone="danger"
          title={t('common.errorGeneric')}
          action={
            <Button variant="secondary" onClick={() => session.refetch()}>
              {t('common.retry')}
            </Button>
          }
        />
      </SessionSplash>
    );
  }
  if (!session.data) return <SessionSplash companyName={companyName} />;
  return <LegalGate companyName={companyName}>{children}</LegalGate>;
};
