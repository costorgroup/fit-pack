'use client';

import { ApiError, type TLegalStatus, unwrap } from '@fitpack/api-client';
import { t } from '@fitpack/i18n';
import { Alert, Button, LegalReviewDialog, SessionSplash } from '@fitpack/ui-web';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api';
import { LEGAL_STATUS_KEY, useLegalStatus, versionPageUrl } from '@/lib/legal';
import { useSetSession } from '@/lib/session';
import { RESTRICTED_ALLOWED_PATHS, RESTRICTED_LINKS } from './data';
import { SNotice } from './styles';
import type { TLegalGateProps } from './types';

type TOutstanding = TLegalStatus['outstanding'][number];

/**
 * Updated terms / privacy policy gate (ADR 037). The server decides; while something is
 * outstanding the app shows the required review instead of its pages — except support,
 * billing and privacy rights, which stay reachable with a reminder. If the status cannot be
 * checked the app stays locked with a retry, never silently unlocked.
 */
export const LegalGate = ({ companyName, children }: TLegalGateProps) => {
  const status = useLegalStatus(true);
  const queryClient = useQueryClient();
  const pathname = usePathname();
  const router = useRouter();
  const setSession = useSetSession();
  const [reviewing, setReviewing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signOut = useMutation({
    mutationFn: () => unwrap(api.POST('/v1/auth/logout', { body: {} })),
    onSettled: () => {
      setSession(null);
      router.replace('/login');
    },
  });

  const confirm = async (
    items: { documentVersionId: string; action: TOutstanding['action'] }[],
  ) => {
    setError(null);
    try {
      const next = await unwrap(api.POST('/v1/legal/acceptances', { body: { items } }));
      queryClient.setQueryData(LEGAL_STATUS_KEY, next);
      if (next.allowed) {
        setReviewing(false);
        // Anything that failed while locked loads again.
        void queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'legal' });
      }
    } catch (e) {
      if (e instanceof ApiError && e.code === 'LEGAL_VERSION_STALE') {
        setError(t('legal.stale'));
        await status.refetch();
        return;
      }
      throw e;
    }
  };

  if (status.isPending) return <SessionSplash companyName={companyName} />;
  if (status.isError) {
    return (
      <SessionSplash companyName={companyName}>
        <Alert
          tone="danger"
          title={t('legal.statusFailed')}
          action={
            <>
              <Button variant="secondary" onClick={() => void status.refetch()}>
                {t('common.retry')}
              </Button>
              <Button variant="ghost" onClick={() => signOut.mutate()}>
                Odjavi se
              </Button>
            </>
          }
        />
      </SessionSplash>
    );
  }
  if (status.data.allowed) return <>{children}</>;

  const dialog = (
    <LegalReviewDialog
      open
      items={status.data.outstanding}
      onConfirm={confirm}
      onSignOut={() => signOut.mutate()}
      documentHref={(item) => versionPageUrl(item.document)}
      supportHref="/support"
      links={RESTRICTED_LINKS.filter((link) => link.href !== '/support')}
      error={error}
    />
  );

  const restricted = RESTRICTED_ALLOWED_PATHS.some((path) => pathname.startsWith(path));
  if (restricted && !reviewing) {
    return (
      <>
        {children}
        <SNotice aria-live="polite">
          <Alert
            tone="warning"
            title="Potrebna je vaša potvrda"
            action={<Button onClick={() => setReviewing(true)}>Pregledaj</Button>}
          >
            Do potvrde ažuriranih uslova dostupni su samo podrška, računi i privatnost.
          </Alert>
        </SNotice>
      </>
    );
  }
  return (
    <>
      <SessionSplash companyName={companyName} />
      {dialog}
    </>
  );
};
