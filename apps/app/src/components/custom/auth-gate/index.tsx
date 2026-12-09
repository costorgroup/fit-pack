'use client';

import { t } from '@fitpack/i18n';
import { Alert, Button } from '@fitpack/ui-web';
import type { Route } from 'next';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useSession } from '@/lib/session';
import { SLoading } from './styles';
import type { TAuthGateProps } from './types';

/**
 * Client-side gate for private pages (ADR 003: session cookies live on the API host, so the
 * Next server cannot see them). Private data always comes from the API, which authorizes it.
 */
export const AuthGate = ({ children }: TAuthGateProps) => {
  const session = useSession();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (session.data === null)
      router.replace(`/login?next=${encodeURIComponent(pathname)}` as Route);
  }, [session.data, router, pathname]);

  if (session.isError) {
    return (
      <Alert
        tone="danger"
        title={t('common.errorGeneric')}
        action={
          <Button variant="secondary" onClick={() => session.refetch()}>
            {t('common.retry')}
          </Button>
        }
      />
    );
  }
  if (!session.data) return <SLoading aria-busy="true">{t('common.loading')}</SLoading>;
  return <>{children}</>;
};
