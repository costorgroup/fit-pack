'use client';

import { t } from '@fitpack/i18n';
import { Alert, Button } from '@fitpack/ui-web';
import type { Route } from 'next';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useSession } from '@/lib/session';
import type { TStaffGateProps } from './types';

/** Requires a STAFF session; the API enforces every permission independently (ADR 003). */
export const StaffGate = ({ children }: TStaffGateProps) => {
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
  if (!session.data) return <p aria-busy="true">{t('common.loading')}</p>;
  return <>{children}</>;
};
