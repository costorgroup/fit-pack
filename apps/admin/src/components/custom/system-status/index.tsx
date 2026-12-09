'use client';

import type { THealth } from '@fitpack/api-client';
import { Button, Card } from '@fitpack/ui-web';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { DEPENDENCY_LABELS, STATUS_LABELS } from './data';
import { SBadge, SHeader, SList, SMessage, SMeta, SRow, STitle, type TTone } from './styles';
import type { TSystemStatusProps } from './types';

const TONES: Record<THealth['status'], TTone> = {
  ok: 'success',
  degraded: 'warning',
  down: 'danger',
};

const fetchHealth = async (): Promise<THealth> => {
  const { data, error, response } = await api.GET('/v1/health');
  // 503 still carries a valid health body describing what is down.
  if (data) return data;
  if (response.status === 503 && error) return error as THealth;
  throw new Error(`HTTP ${response.status}`);
};

/** Live API/dependency status for staff, using the generated typed client. */
export const SystemStatus = ({ refreshMs = 15_000 }: TSystemStatusProps) => {
  const query = useQuery({
    queryKey: ['system', 'health'],
    queryFn: fetchHealth,
    refetchInterval: refreshMs,
  });

  return (
    <Card as="section" aria-labelledby="system-status-title" aria-busy={query.isPending}>
      <SHeader>
        <STitle id="system-status-title">Status sistema</STitle>
        {query.data && (
          <SBadge $tone={TONES[query.data.status]} role="status">
            {STATUS_LABELS[query.data.status]}
          </SBadge>
        )}
        {query.isError && (
          <SBadge $tone="danger" role="status">
            API nedostupan
          </SBadge>
        )}
      </SHeader>

      {query.isPending && <SMessage>Provera statusa…</SMessage>}

      {query.isError && (
        <>
          <SMessage>
            Nije moguće kontaktirati API. Proverite da li je pokrenut i da li je ova adresa
            dozvoljena u CORS_ALLOWED_ORIGINS.
          </SMessage>
          <Button variant="secondary" onClick={() => query.refetch()} loading={query.isFetching}>
            Pokušaj ponovo
          </Button>
        </>
      )}

      {query.data && (
        <>
          <SList>
            {(Object.keys(DEPENDENCY_LABELS) as Array<keyof typeof DEPENDENCY_LABELS>).map(
              (key) => {
                const check = query.data.checks[key];
                return (
                  <SRow key={key}>
                    <dt>{DEPENDENCY_LABELS[key]}</dt>
                    <dd>
                      <SBadge $tone={check.status === 'up' ? 'success' : 'danger'}>
                        {STATUS_LABELS[check.status]}
                        {check.status === 'up' ? ` · ${check.latencyMs} ms` : ''}
                      </SBadge>
                    </dd>
                  </SRow>
                );
              },
            )}
          </SList>
          <SMeta>
            Poslednja provera:{' '}
            {new Date(query.data.time).toLocaleTimeString('sr-Latn-RS', {
              timeZone: 'Europe/Belgrade',
            })}
          </SMeta>
        </>
      )}
    </Card>
  );
};
