'use client';

import { t } from '@fitpack/i18n';
import { Alert, Button, SessionSplash } from '@fitpack/ui-web';
import type { Route } from 'next';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useSession } from '@/lib/session';
import type { TStaffGateProps } from './types';

/**
 * Requires a STAFF session before anything of the console renders: the loading screen covers
 * the check and the redirect, so signed-out visitors never see the shell. The session cookie lives
 * on the API host (ADR 003), so this cannot run in the Next proxy; the API authorizes every call.
 */
export const StaffGate = ({ companyName, children }: TStaffGateProps) => {
  const session = useSession();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (session.data === null)
      router.replace(`/login?next=${encodeURIComponent(pathname)}` as Route);
  }, [session.data, router, pathname]);

  if (session.isError) {
    return (
      <SessionSplash companyName={companyName} suffix="Admin">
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
  if (!session.data) return <SessionSplash companyName={companyName} suffix="Admin" />;
  return <>{children}</>;
};
